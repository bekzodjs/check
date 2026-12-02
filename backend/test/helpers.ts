import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Role } from '../src/common/enums';
import { setupApp } from '../src/setup-app';
import { UsersService } from '../src/users/users.service';

export const PASSWORD = 'Passw0rd123';

export async function createApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  setupApp(app);
  await app.init();
  return app;
}

let counter = 0;

/** Creates a user with the given role directly through the service and logs them in. */
export async function makeUser(app: INestApplication<App>, role: Role) {
  counter += 1;
  const email = `${role}${counter}@test.uz`;
  const user = await app.get(UsersService).create({
    first_name: role,
    last_name: `User${counter}`,
    email,
    password: PASSWORD,
    role,
  });
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return { user, token: res.body.access as string, refresh: res.body.refresh as string };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
