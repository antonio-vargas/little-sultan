---
name: nestjs-backend
description: Backend NestJS 12 en backend/ que genera la ilustración del avatar bordado con Gemini (@google/genai). Úsalo al crear o modificar módulos, controladores, servicios, DTOs, pruebas o configuración dentro de backend/.
---

# Backend NestJS (`backend/`)

Paquete independiente con su propio `package.json` y `node_modules`: ejecuta los comandos **dentro de `backend/`**.

Dependencias: `@nestjs/{common,core,platform-express,config,throttler}` 12, `class-validator` + `class-transformer`, `@google/genai`, `rxjs`. Dev: `@nestjs/cli`, `@nestjs/testing`, `supertest`, `tsx`, TypeScript 6 (CommonJS, decoradores con `emitDecoratorMetadata`).

```
cd backend
npm run start:dev   # nest start --watch
npm run typecheck
npm test            # tsx --test test/*.spec.ts (node:test, no Jest)
npm run build
```

## Estructura esperada

```
backend/src/
  main.ts                 # bootstrap, ValidationPipe global, prefijo /api/v1
  app.module.ts           # ConfigModule.forRoot({ isGlobal: true }), ThrottlerModule
  avatars/
    avatars.module.ts
    avatars.controller.ts
    avatars.service.ts    # llama a Gemini
    dto/generate-avatar.dto.ts
backend/test/*.spec.ts
```

## Reglas

- Un módulo por feature; controladores delgados, lógica en servicios inyectables.
- **DTOs con `class-validator`** y `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` global. (Zod es del frontend Next; aquí no.)
- Config solo vía `ConfigService` (`GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`); nunca leas `process.env` disperso ni registres la clave.
- Protege el endpoint de generación con `@nestjs/throttler` (cuesta dinero por llamada).
- Gemini se llama **solo desde el servidor** con `@google/genai`. El prompt se arma a partir de rasgos del catálogo (`HAIR_CHESTNUT_LIGHT`, etc. de `src/lib/avatar/catalog.ts` del frontend) o texto libre saneado; la imagen es una referencia para el ponchado, no un color final.
- Contrato compatible con el frontend: `POST /api/v1/ai/avatars`, `GET /api/v1/ai/avatars/:id`, `GET /api/v1/ai/avatars/:id/image`, respuestas en `snake_case`, errores con `HttpException` en español.
- Reutiliza la caché por combinación de rasgos (la tabla `ai_avatar_generations` la gestiona Prisma en el proyecto Next); no generes dos veces la misma combinación.
- Pruebas: `Test.createTestingModule` + `supertest`, con el cliente de Gemini simulado (nunca llames a la API real en tests).
