import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import type { AppConfig } from './config';

export async function createApp(cfg: AppConfig): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule.forRoot(cfg), { logger: cfg.NODE_ENV === 'test' ? false : ['error', 'warn', 'log'] });
  // голосовые приходят от бота в base64 (до ~2 МБ аудио)
  (app as unknown as { useBodyParser(type: string, opts: { limit: string }): void }).useBodyParser('json', { limit: '4mb' });
  app.use(helmet());
  app.setGlobalPrefix('api');
  const origins = cfg.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  app.enableCors({ origin: origins, methods: ['GET', 'POST', 'PATCH', 'DELETE'], allowedHeaders: ['Authorization', 'Content-Type'], maxAge: 600 });
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  if (cfg.SWAGGER_ENABLED) {
    const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('LIFE API').setVersion('0.1').addBearerAuth().build());
    SwaggerModule.setup('docs', app, doc);
  }
  app.enableShutdownHooks();
  return app;
}
