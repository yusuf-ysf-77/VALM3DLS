import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const port = Number(configService.get<string>('PORT') || 4000);
  const frontendOrigin =
    configService.get<string>('FRONTEND_ORIGIN') || 'http://localhost:3000';
  const adminOrigin =
    configService.get<string>('ADMIN_ORIGIN') || 'http://localhost:3001';

  const allowedOrigins = Array.from(
    new Set([
      frontendOrigin.trim().replace(/\/+$/, ''),
      adminOrigin.trim().replace(/\/+$/, ''),
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
    ]),
  );

  app.use(json({ limit: '5mb' }));
  app.use(urlencoded({ extended: true, limit: '5mb' }));

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new PrismaExceptionFilter());

  await app.listen(port);
  console.log(
    `[VALMEDLS Backend] RESTful API berjalan di http://localhost:${port}/api (User: ${frontendOrigin}, Admin: ${adminOrigin})`,
  );
}

bootstrap();
