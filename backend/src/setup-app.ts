import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Shared app configuration used by main.ts and by e2e tests (so tests hit the exact same setup). */
export function setupApp(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true, // e.g. sending "role" to /auth/register → 400
      transform: true,
    }),
  );
  app.enableCors({
    origin: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim()),
    credentials: true,
  });
  return app;
}
