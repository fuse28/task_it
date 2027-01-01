import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'fs';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { json, urlencoded } from 'express';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { AppValidationPipe } from './common/app-validation.pipe';

// Local development reads .env. In production (Docker, Render, AWS...) the platform injects real
// environment variables and there is no .env file, so loading must be optional.
if (existsSync('.env')) process.loadEnvFile();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false, // registered below, with per-route size limits
  });

  // Security headers (no sniffing, no framing, HSTS, ...). The API only returns JSON.
  app.use(helmet());

  // Hosts like Render put one proxy in front of the app. Trusting it makes req.ip the visitor's
  // address, so rate limits apply per visitor and not to everyone at once.
  // TRUST_PROXY = number of proxies in front of the app (Render: 1). Without a proxy, trusting
  // X-Forwarded-For would let anyone pick their own IP and dodge the rate limits.
  app.set(
    'trust proxy',
    Number(
      process.env.TRUST_PROXY ??
        (process.env.NODE_ENV === 'production' ? 1 : 0),
    ),
  );

  // Small bodies everywhere (an unauthenticated 1 MB body with many keys used to tie up the
  // server for seconds). Only saving a whiteboard or diagram needs large JSON.
  app.use(['/drawings', '/flow-diagrams'], json({ limit: '25mb' }));
  app.use(json({ limit: '100kb' }));
  app.use(urlencoded({ extended: false, limit: '100kb' }));

  // CORS: set CORS_ORIGIN to your frontend URL(s), comma-separated, in production.
  // Left unset (local development) every origin is allowed.
  const origins = process.env.CORS_ORIGIN?.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors(origins?.length ? { origin: origins } : undefined);

  // One consistent, safe error format for every failure (see the filter for details).
  app.useGlobalFilters(new AllExceptionsFilter());

  // Validation for every body (see AppValidationPipe for what it adds).
  app.useGlobalPipes(new AppValidationPipe());

  const port = process.env.PORT || 5000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
}
void bootstrap();
