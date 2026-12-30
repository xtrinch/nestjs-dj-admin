import { Module } from '@nestjs/common';
import { ADMIN_ADAPTER } from '#src/admin/admin.constants.js';
import { Prisma8AdminAdapter } from '#src/prisma-8/index.js';
import { AdminModule } from '#src/admin/admin.module.js';
import { verifyPassword } from '../../prisma-demo-app/src/auth/password.js';
import { DemoDataService } from './database/demo-data.service.js';
import { DemoTestController } from './database/demo-test.controller.js';
import { Prisma8AdminAuditStore } from './modules/admin-audit/prisma-8-admin-audit.store.js';
import { DB, createDb } from './prisma/db.js';
import type { Db } from './prisma/db.js';
import { CategoryModule } from '../../prisma-demo-app/src/modules/category/category.module.js';
import { OrderDetailModule } from '../../prisma-demo-app/src/modules/order-detail/order-detail.module.js';
import { OrderModule } from '../../prisma-demo-app/src/modules/order/order.module.js';
import { ProductModule } from '../../prisma-demo-app/src/modules/product/product.module.js';
import { Role } from '../../prisma-demo-app/src/modules/user/user.entity.js';
import { UserModule } from '../../prisma-demo-app/src/modules/user/user.module.js';
import { DEMO_PERMISSIONS, permissionsForDemoRole } from '../../shared/src/admin-permissions.js';

const db = createDb();

@Module({
  imports: [
    CategoryModule,
    OrderDetailModule,
    OrderModule,
    ProductModule,
    UserModule,
    AdminModule.forRoot({
      path: '/admin',
      branding: {
        siteHeader: 'Northwind Admin',
        siteTitle: 'Northwind Admin',
        indexTitle: 'Northwind administration',
        accentColor: '#7aa37a',
      },
      display: {
        locale: 'en-US',
        dateFormat: {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        },
        dateTimeFormat: {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        },
      },
      auth: {
        authenticate: async ({ email, password }) => {
          const user = await db.orm.public.User.first({ email });

          if (!user || !user.active) {
            return null;
          }

          if (!verifyPassword(password, user.passwordHash)) {
            return null;
          }

          return {
            id: String(user.id),
            permissions: permissionsForDemoRole(user.role),
            email: user.email,
            isSuperuser: user.role === Role.ADMIN,
          };
        },
      },
      auditLog: {
        enabled: true,
        permissions: {
          read: [DEMO_PERMISSIONS.audit.read],
        },
        store: new Prisma8AdminAuditStore(db),
      },
    }),
  ],
  controllers: [DemoTestController],
  providers: [
    { provide: DB, useValue: db },
    {
      provide: ADMIN_ADAPTER,
      useFactory: (client: Db) => new Prisma8AdminAdapter(client),
      inject: [DB],
    },
    DemoDataService,
  ],
})
export class AppModule {}
