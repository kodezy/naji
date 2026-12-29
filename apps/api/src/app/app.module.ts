import { type DynamicModule, Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE, Reflector } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";

import { AuthModule } from "../modules/auth/auth.module.js";
import { SessionGuard } from "../modules/auth/session/session.guard.js";
import { CatalogModule } from "../modules/catalog/catalog.module.js";
import { CommunitiesModule } from "../modules/communities/communities.module.js";
import { CustomersModule } from "../modules/customers/customers.module.js";
import { DeletionModule } from "../modules/deletion/deletion.module.js";
import { ExportModule } from "../modules/export/export.module.js";
import { HealthModule } from "../modules/health/health.module.js";
import { InventoryModule } from "../modules/inventory/inventory.module.js";
import { McpModule } from "../modules/mcp/mcp.module.js";
import { PerformanceModule } from "../modules/performance/performance.module.js";
import { RealtimeInterceptor } from "../modules/realtime/realtime.interceptor.js";
import { RealtimeModule } from "../modules/realtime/realtime.module.js";
import { ReferenceModule } from "../modules/reference/reference.module.js";
import { TransactionsModule } from "../modules/transactions/transactions.module.js";
import type { AppConfig } from "../shared/config/config.js";
import { ConfigModule } from "../shared/config/config.module.js";
import { usesAccessTokenAuth } from "../shared/http/access-token-auth.js";
import { HttpErrorFilter } from "../shared/http/http-error.filter.js";
import { NullCharacterPipe } from "../shared/http/null-character.pipe.js";
import { OriginGuard } from "../shared/http/origin.guard.js";
import type { MailSender } from "../shared/mail/mail.js";
import { MailModule } from "../shared/mail/mail.module.js";
import { PrismaModule } from "../shared/prisma/prisma.module.js";
import { RateLimitModule } from "../shared/rate-limit/rate-limit.module.js";
import { RateLimitStore } from "../shared/rate-limit/rate-limit.store.js";
import { RedisModule } from "../shared/redis/redis.module.js";
import { StorageModule } from "../shared/storage/storage.module.js";

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    RateLimitModule,
    StorageModule,
    AuthModule,
    CatalogModule,
    ReferenceModule,
    CustomersModule,
    CommunitiesModule,
    PerformanceModule,
    InventoryModule,
    TransactionsModule,
    DeletionModule,
    McpModule,
    RealtimeModule,
    ExportModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: HttpErrorFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_PIPE, useClass: NullCharacterPipe },
    { provide: APP_INTERCEPTOR, useClass: RealtimeInterceptor },
  ],
})
export class AppModule {
  static register(config: AppConfig, mailSender?: MailSender): DynamicModule {
    const reflector = new Reflector();

    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        MailModule.forRoot(mailSender),
        ThrottlerModule.forRootAsync({
          inject: [RateLimitStore],
          useFactory: (storage: RateLimitStore) => ({
            storage,
            getTracker: (req) => String(req.ip ?? ""),
            generateKey: (_context, tracker, throttlerName) => `${throttlerName}:${tracker}`,
            throttlers: [
              {
                name: "default",
                ttl: config.rateLimit.ttlMs,
                limit: config.rateLimit.limit,
                skipIf: (context) => !config.rateLimit.nestEnabled || usesAccessTokenAuth(reflector, context),
              },
              {
                name: "mcp",
                ttl: config.rateLimit.mcpTtlMs,
                limit: config.rateLimit.mcpLimit,
                skipIf: (context) => !config.rateLimit.nestEnabled || !usesAccessTokenAuth(reflector, context),
              },
            ],
          }),
        }),
      ],
    };
  }
}
