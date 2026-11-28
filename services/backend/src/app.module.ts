import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ErrorFilter } from './http/error.filter';
import { ResponseInterceptor } from './http/response.interceptor';

@Module({
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: ErrorFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
  ],
})
export class AppModule {}
