import { NotFoundException } from '@nestjs/common';
import { or } from '@prisma/orm-postgres/orm-client';
import { BigNumber } from '@prisma/orm-postgres/runtime';
import type {
  AdminAdapter,
  AdminAdapterResource,
  AdminEntity,
  AdminFieldSchema,
  AdminListQuery,
  AdminSearchField,
} from '../admin/types/admin.types.js';

type Row = Record<string, unknown>;

/** The part of the client returned by `postgres()` from `@prisma/orm-postgres/runtime` that the adapter uses. */
export type Prisma8Client = {
  readonly contract: object;
  readonly orm: object;
  transaction(run: (tx: any) => Promise<any>): Promise<any>;
};

type ContractModel = {
  fields: Record<string, { type: { codecId?: string } }>;
  relations: Record<string, { to: { model: string; namespace: string } }>;
};

type Contract = {
  domain: { namespaces: Record<string, { models: Record<string, ContractModel> }> };
};

type ModelRef = { namespace: string; name: string; definition: ContractModel };

// Models are looked up by name at runtime, so their collections cannot be typed here.
type Collection = any;
type Filter = (fields: any, tools: any) => any;

export class Prisma8AdminAdapter implements AdminAdapter {
  constructor(private readonly db: Prisma8Client) {}

  async findMany<TModel extends AdminEntity>(
    resource: AdminAdapterResource<TModel>,
    query: AdminListQuery,
  ) {
    const model = this.resolveModel(resource);
    const filtered = applyFilters(
      this.collection(model),
      await this.buildFilters(model, resource, query),
    );
    const { sort } = query;
    const direction = query.order === 'desc' ? 'desc' : 'asc';
    const sorted = sort ? filtered.orderBy((fields: any) => fields[sort][direction]()) : filtered;
    const [items, { total }] = await Promise.all([
      includeRelations(sorted, resource)
        .offset((query.page - 1) * query.pageSize)
        .limit(query.pageSize)
        .all(),
      filtered.aggregate((aggregate: any) => ({ total: aggregate.count() })),
    ]);

    return { items: items as TModel[], total: total as number };
  }

  async findOne<TModel extends AdminEntity>(resource: AdminAdapterResource<TModel>, id: string) {
    const model = this.resolveModel(resource);
    return (await includeRelations(this.byId(model, id), resource).first()) as TModel | null;
  }

  async create<TModel extends AdminEntity>(
    resource: AdminAdapterResource<TModel>,
    data: Partial<TModel>,
  ) {
    const model = this.resolveModel(resource);
    const values = toFieldValues(model, data);

    for (const field of manyToManyFields(resource)) {
      const linked = this.readLinkedKeys(model, field, values[field.name]);
      if (linked) {
        values[field.name] = (relation: any) => [relation.connect(linked.criteria)];
      }
    }

    return (await includeRelations(this.collection(model), resource).create(values)) as TModel;
  }

  async update<TModel extends AdminEntity>(
    resource: AdminAdapterResource<TModel>,
    id: string,
    data: Partial<TModel>,
  ) {
    const model = this.resolveModel(resource);
    const values = toFieldValues(model, data);
    const relationUpdates = manyToManyFields(resource).flatMap((field) => {
      const linked = this.readLinkedKeys(model, field, values[field.name]);
      return linked ? [{ name: field.name, ...linked }] : [];
    });

    const save = async (client: Prisma8Client) => {
      if (relationUpdates.length > 0) {
        const current = await includeRelations(this.byId(model, id, client), resource).first();

        for (const { name, keyField, criteria } of relationUpdates) {
          // Prisma 8 has no `set` for relations, so the difference is unlinked and linked explicitly.
          const linkedKeys = ((current?.[name] ?? []) as Row[]).map((row) => row[keyField]);
          const nextKeys = criteria.map((criterion) => criterion[keyField]);
          const removed = linkedKeys.filter((key) => !nextKeys.includes(key));
          const added = nextKeys.filter((key) => !linkedKeys.includes(key));

          values[name] = (relation: any) => [
            ...(removed.length > 0
              ? [relation.disconnect(removed.map((key) => ({ [keyField]: key })))]
              : []),
            ...(added.length > 0 ? [relation.connect(added.map((key) => ({ [keyField]: key })))] : []),
          ];
        }
      }

      return includeRelations(this.byId(model, id, client), resource).updateFirst(values);
    };

    const updated = relationUpdates.length > 0
      ? await this.db.transaction((tx) => save(tx as Prisma8Client))
      : await save(this.db);

    return assertFound(updated, resource, id) as TModel;
  }

  async delete<TModel extends AdminEntity>(resource: AdminAdapterResource<TModel>, id: string) {
    const record = this.byId(this.resolveModel(resource), id);
    const deleted = resource.softDelete
      ? await record.updateFirst(
          toFieldValues(this.resolveModel(resource), {
            [resource.softDelete.fieldName]: new Date(),
          }),
        )
      : await record.deleteFirst();

    assertFound(deleted, resource, id);
  }

  async distinct<TModel extends AdminEntity>(resource: AdminAdapterResource<TModel>, field: string) {
    const softDeleteField = resource.softDelete?.fieldName;
    const rows: Row[] = await applyFilters(
      this.collection(this.resolveModel(resource)),
      softDeleteField ? [(fields) => fields[softDeleteField].isNull()] : [],
    )
      .select(field)
      .distinct(field)
      .all();

    return rows.map((row) => row[field] as string | number);
  }

  private collection(model: ModelRef, client: Pick<Prisma8Client, 'orm'> = this.db): Collection {
    return (client.orm as Record<string, Record<string, Collection>>)[model.namespace][model.name];
  }

  private byId(model: ModelRef, id: string, client?: Pick<Prisma8Client, 'orm'>): Collection {
    return this.collection(model, client).where({ id: toFieldValue(model, 'id', id) });
  }

  private resolveModel(resource: AdminAdapterResource<any>): ModelRef {
    return this.findModel(resource.model?.name ?? resource.resourceName);
  }

  private findModel(name: string): ModelRef {
    const candidates = modelNameCandidates(name);
    const { namespaces } = (this.db.contract as Contract).domain;
    const models = Object.entries(namespaces)
      .sort(([left], [right]) => Number(right === 'public') - Number(left === 'public'))
      .flatMap(([namespace, entry]) =>
        Object.entries(entry.models).map(([modelName, definition]) => ({
          namespace,
          name: modelName,
          definition,
        })),
      );
    const match = candidates
      .map((candidate) => models.find((model) => normalizeName(model.name) === candidate))
      .find((model) => model !== undefined);

    if (!match) {
      throw new Error(`Prisma model "${name}" not found in the contract`);
    }

    return match;
  }

  private relatedModel(model: ModelRef, relationName: string): ModelRef {
    const relation = model.definition.relations[relationName];
    if (!relation) {
      throw new Error(`Prisma model "${model.name}" has no relation "${relationName}"`);
    }

    const { namespace, model: name } = relation.to;
    const { namespaces } = (this.db.contract as Contract).domain;
    return { namespace, name, definition: namespaces[namespace].models[name] };
  }

  private readLinkedKeys(model: ModelRef, field: AdminFieldSchema, value: unknown) {
    if (!Array.isArray(value)) {
      return null;
    }

    const keyField = field.relation?.option.valueField ?? 'id';
    const related = this.relatedModel(model, field.name);
    const keys = new Set(value.map((entry) => toFieldValue(related, keyField, entry)));
    return { keyField, criteria: [...keys].map((key): Row => ({ [keyField]: key })) };
  }

  private async buildFilters(
    model: ModelRef,
    resource: AdminAdapterResource,
    query: AdminListQuery,
  ): Promise<Filter[]> {
    const filters: Filter[] = [];
    const softDeleteField = resource.softDelete?.fieldName;
    const softDeleteFilterField = resource.softDelete?.filterField;

    if (softDeleteField) {
      const state = softDeleteFilterField ? query.filters?.[softDeleteFilterField] : undefined;
      if (state === 'deleted') {
        filters.push((fields) => fields[softDeleteField].isNotNull());
      } else if (state !== 'all') {
        filters.push((fields) => fields[softDeleteField].isNull());
      }
    }

    if (query.search && resource.search.length > 0) {
      const { search } = query;
      const clauses = await Promise.all(
        resource.search.map((field) => this.buildSearchFilter(model, field, search)),
      );
      filters.push((fields, tools) => or(...clauses.map((clause) => clause(fields, tools))));
    }

    for (const [name, value] of Object.entries(query.filters ?? {})) {
      if (value === undefined || (softDeleteField && name === softDeleteFilterField)) {
        continue;
      }

      const relation = resource.fields.find((field) => field.name === name)?.relation;
      if (relation?.kind === 'many-to-many') {
        const keyField = relation.option.valueField ?? 'id';
        const matches = matchValue(this.relatedModel(model, name), keyField, value);
        filters.push((fields) => fields[name].some(matches));
        continue;
      }

      filters.push(matchValue(model, name, value));
    }

    return filters;
  }

  private async buildSearchFilter(
    model: ModelRef,
    field: AdminSearchField,
    search: string,
  ): Promise<Filter> {
    if (field.kind === 'field') {
      return containsText(field.path, search);
    }

    if (field.relationKind === 'many-to-many') {
      const matches = containsText(field.targetField, search);
      return (fields) => fields[field.relationField].some(matches);
    }

    const rows: Row[] = await this.collection(this.findModel(field.relationResource))
      .where(containsText(field.targetField, search))
      .select(field.valueField)
      .all();
    const keys = rows.map((row) => row[field.valueField]).filter((value) => value != null);
    return (fields) => fields[field.relationField].in(keys);
  }
}

function applyFilters(collection: Collection, filters: Filter[]): Collection {
  return filters.reduce((current, filter) => current.where(filter), collection);
}

function includeRelations(collection: Collection, resource: AdminAdapterResource<any>): Collection {
  return manyToManyFields(resource).reduce(
    (current, field) => current.include(field.name),
    collection,
  );
}

function manyToManyFields(resource: AdminAdapterResource<any>): AdminFieldSchema[] {
  return resource.fields.filter((field) => field.relation?.kind === 'many-to-many');
}

function matchValue(model: ModelRef, name: string, value: unknown): Filter {
  return Array.isArray(value)
    ? (fields) => fields[name].in(value.map((entry) => toFieldValue(model, name, entry)))
    : (fields) => fields[name].eq(toFieldValue(model, name, value));
}

function containsText(name: string, search: string): Filter {
  const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  // Only text fields have `ilike`, so everything else, such as enums and numbers, is searched as text.
  return (fields, { fns }) =>
    fns.ilike(fns.raw`${fields[name]}::text`.returns('pg/text@1'), pattern);
}

function toFieldValues(model: ModelRef, data: object): Row {
  return Object.fromEntries(
    Object.entries(data).map(([name, value]) => [name, toFieldValue(model, name, value)]),
  );
}

/** Admin input arrives as JSON or URL text, while Prisma 8 accepts only the exact type of each field. */
function toFieldValue(model: ModelRef, name: string, value: unknown): unknown {
  switch (model.definition.fields[name]?.type.codecId) {
    case 'pg/int2@1':
    case 'pg/int4@1':
    case 'pg/int8number@1':
      return isNumericText(value) ? Number(value) : value;
    case 'pg/int8@1':
      return Number.isInteger(value) || (typeof value === 'string' && /^-?\d+$/.test(value))
        ? BigInt(value as string | number)
        : value;
    case 'pg/numeric-bignumber@1':
      return typeof value === 'number' || isNumericText(value) ? new BigNumber(value) : value;
    case 'pg/timestamp-date@1':
    case 'pg/timestamptz-date@1':
      return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? new Date(value) : value;
    case 'pg/date-string@1':
      return value instanceof Date ? value.toISOString().slice(0, 10) : value;
    default:
      return value;
  }
}

function isNumericText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
}

function assertFound(row: unknown, resource: AdminAdapterResource<any>, id: string): unknown {
  if (row === null) {
    throw new NotFoundException(`${resource.label} "${id}" not found`);
  }

  return row;
}

function modelNameCandidates(name: string): string[] {
  const normalized = normalizeName(name);
  return [normalized, normalized.replace(/ies$/, 'y'), normalized.replace(/es$/, ''), normalized.replace(/s$/, '')];
}

function normalizeName(name: string): string {
  return name.replace(/[^a-z0-9]/gi, '').toLowerCase();
}
