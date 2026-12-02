import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AppModule } from './app.module';
import { setupApp } from './setup-app';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupApp(app);

  const config = new DocumentBuilder()
    .setTitle('Webtexno Mini CRM API')
    .setDescription(
      'REST API: auth (JWT), users, clients, tasks, comments, dashboard. Roles: admin, manager, employee.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  // Swagger UI → /api/docs, raw OpenAPI JSON → /api/docs-json
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
  // Redoc → /api/redoc
  app.getHttpAdapter().get('/api/redoc', (_req: Request, res: Response) => {
    res.type('html').send(`<!doctype html><html><head><title>Webtexno CRM — ReDoc</title>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1">
</head><body><redoc spec-url="/api/docs-json"></redoc>
<script src="https://cdn.redoc.ly/redoc/latest/bundles/redoc.standalone.js"></script></body></html>`);
  });

  const port = Number(process.env.PORT || 8000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`API: http://localhost:${port}/api/v1  |  Docs: http://localhost:${port}/api/docs`, 'Bootstrap');
}
bootstrap();
