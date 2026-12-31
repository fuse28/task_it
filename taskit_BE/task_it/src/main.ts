import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'fs';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';

// Local development reads .env. In production (Docker, Render, AWS...) the platform injects real
// environment variables and there is no .env file, so loading must be optional.
if (existsSync('.env')) process.loadEnvFile();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Security headers (no sniffing, no framing, HSTS, ...). The API only returns JSON.
  app.use(helmet());

  // Hosts like Render put one proxy in front of the app. Trusting it makes req.ip the visitor's
  // address, so rate limits apply per visitor and not to everyone at once.
  app.set('trust proxy', 1);

  // Drawings and diagrams are stored as JSON; the 100kb default is too small.
  app.useBodyParser('json', { limit: '25mb' });

  // CORS: set CORS_ORIGIN to your frontend URL(s), comma-separated, in production.
  // Left unset (local development) every origin is allowed.
  const origins = process.env.CORS_ORIGIN?.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors(origins?.length ? { origin: origins } : undefined);

  // One consistent, safe error format for every failure (see the filter for details).
  app.useGlobalFilters(new AllExceptionsFilter());

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT || 5000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
}
void bootstrap();
