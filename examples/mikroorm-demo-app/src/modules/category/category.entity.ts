import { Collection } from '@mikro-orm/core';
import { Entity, ManyToMany, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { Product } from '../product/product.entity.js';

@Entity({ tableName: 'categories' })
export class Category {
  @PrimaryKey({ autoincrement: true })
  id!: number;

  @Property({ unique: true })
  name!: string;

  @Property({ columnType: 'text', default: '' })
  description: string = '';

  @Property()
  createdById!: number;

  @ManyToMany({
    entity: () => Product,
    mappedBy: (product) => product.categories,
  })
  products: Collection<Product> = new Collection<Product>(this);

  @Property({ onCreate: () => new Date() })
  createdAt: Date = new Date();

  @Property({ onCreate: () => new Date(), onUpdate: () => new Date() })
  updatedAt: Date = new Date();
}
