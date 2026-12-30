import { Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { BigNumber } from '@prisma/orm-postgres/runtime';
import {
  buildDeliveryTime,
  buildDemoCategoryDefs,
  buildDemoProductDefs,
  buildFulfillmentAt,
  buildInternalNote,
  buildOrderDate,
} from '#examples-shared/prisma-demo-seed.js';
import { hashPassword } from '../../../prisma-demo-app/src/auth/password.js';
import { DB } from '../prisma/db.js';
import type { Db } from '../prisma/db.js';

const DEMO_USERS = [
  { email: 'ada@example.com', phone: '+1 206 555 0101', profileUrl: 'https://example.com/users/ada', role: 'admin', password: 'admin123', active: true },
  { email: 'grace@example.com', phone: '+1 206 555 0102', profileUrl: 'https://example.com/users/grace', role: 'editor', password: 'editor123', active: true },
  { email: 'linus@example.com', phone: '+1 206 555 0103', profileUrl: 'https://example.com/users/linus', role: 'viewer', password: 'viewer123', active: false },
] as const;

const ORDER_COUNT = 22;
const ORDER_DETAIL_COUNT = 36;
const SOFT_DELETED_SKU = 'NW-012';

@Injectable()
export class DemoDataService implements OnApplicationBootstrap, OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Db) {}

  async onApplicationBootstrap(): Promise<void> {
    const { total } = await this.db.orm.public.User.aggregate((aggregate) => ({
      total: aggregate.count(),
    }));
    if (total === 0) {
      await this.seed();
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.close();
  }

  async reset(): Promise<void> {
    await this.db.execute(
      this.db.raw.sql`
        TRUNCATE TABLE
          "AdminAuditLog", "OrderDetail", "ProductCategory", "Order", "Product", "Category", "User"
        RESTART IDENTITY CASCADE
      `.affectedCount().build(),
    );
    await this.seed();
  }

  private async seed(): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { User, Order, Category, Product, OrderDetail } = tx.orm.public;

      const users = [];
      for (const { password, ...user } of DEMO_USERS) {
        users.push(await User.create({ ...user, passwordHash: hashPassword(password) }));
      }

      const statuses = ['pending', 'paid', 'cancelled'] as const;
      const orders = [];
      for (let index = 0; index < ORDER_COUNT; index += 1) {
        orders.push(
          await Order.create({
            number: `ORD-${1001 + index}`,
            orderDate: buildOrderDate(index).toISOString().slice(0, 10),
            deliveryTime: buildDeliveryTime(index),
            fulfillmentAt: buildFulfillmentAt(index),
            userId: users[index % users.length]!.id,
            status: statuses[index % statuses.length]!,
            total: new BigNumber((79 + index * 17.35).toFixed(2)),
            internalNote: buildInternalNote(index),
          }),
        );
      }

      for (const [index, category] of buildDemoCategoryDefs().entries()) {
        await Category.create({ ...category, createdById: users[index % users.length]!.id });
      }

      const products = [];
      for (const { categoryNames, unitPrice, ...product } of buildDemoProductDefs()) {
        products.push(
          await Product.create({
            ...product,
            unitPrice: new BigNumber(unitPrice),
            deletedAt: product.sku === SOFT_DELETED_SKU ? new Date(Date.UTC(2026, 3, 12, 10, 15)) : null,
            categories: (relation) => relation.connect(categoryNames.map((name) => ({ name }))),
          }),
        );
      }

      for (let index = 0; index < ORDER_DETAIL_COUNT; index += 1) {
        const product = products[(index * 2) % products.length]!;
        await OrderDetail.create({
          orderId: orders[index % orders.length]!.id,
          productId: product.id,
          unitPrice: product.unitPrice,
          quantity: 1 + (index % 6),
          discount: new BigNumber([0, 0.05, 0.1][index % 3]!),
        });
      }
    });
  }
}
