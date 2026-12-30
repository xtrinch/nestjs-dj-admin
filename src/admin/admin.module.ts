import { DynamicModule, Inject, Module, NestModule } from '@nestjs/common';
import { DiscoveryModule, MetadataScanner } from '@nestjs/core';
import { AdminRegistry } from './admin.registry.js';
import { ADMIN_ADAPTER, ADMIN_OPTIONS } from './admin.constants.js';
import { AdminController } from './controllers/admin.controller.js';
import { AdminExtensionRegistry } from '../extension-api/extension.registry.js';
import { AdminAuthService } from './services/admin-auth.service.js';
import { AdminAuditService } from './services/admin-audit.service.js';
import { DtoIntrospectorService } from './services/dto-introspector.service.js';
import { AdminPermissionService } from './services/admin-permission.service.js';
import { AdminService } from './services/admin.service.js';
import { AdminUiService } from './services/admin-ui.service.js';
import type { AdminModuleOptions } from './types/admin.types.js';

@Module({
  imports: [DiscoveryModule],
  controllers: [AdminController],
  providers: [
    MetadataScanner,
    AdminRegistry,
    AdminExtensionRegistry,
    AdminAuthService,
    AdminAuditService,
    DtoIntrospectorService,
    AdminPermissionService,
    AdminService,
    AdminUiService,
  ],
  exports: [AdminRegistry, AdminExtensionRegistry, AdminService, AdminAuthService, AdminAuditService],
})
export class AdminModule implements NestModule {
  constructor(@Inject(AdminUiService) private readonly ui: AdminUiService) {}

  // Runs before Nest adds any routes. Later, `:resource/:id` would answer requests for the UI's assets.
  configure(): void {
    this.ui.mount();
  }

  static forRoot(options: AdminModuleOptions): DynamicModule {
    return {
      module: AdminModule,
      providers: [
        {
          provide: ADMIN_OPTIONS,
          useValue: options,
        },
        ...(options.adapter
          ? [
              typeof options.adapter === 'function'
                ? {
                    provide: ADMIN_ADAPTER,
                    useClass: options.adapter,
                  }
                : {
                    ...options.adapter,
                    provide: ADMIN_ADAPTER,
                  },
            ]
          : []),
      ],
      exports: [ADMIN_OPTIONS],
    };
  }
}
