import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Role } from '../src/common/enums';
import { User } from '../src/users/user.entity';
import { auth, createApp, makeUser } from './helpers';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
  });
  afterAll(async () => {
    await app.close();
  });

  const body = {
    first_name: 'Ali',
    last_name: 'Valiyev',
    email: 'Ali@Example.com',
    password: 'Secret123',
    phone: '+998901234567',
  };

  it('register → always creates an employee, returns tokens, hides password', async () => {
    const res = await api().post('/api/v1/auth/register').send(body).expect(201);
    expect(res.body.user.role).toBe('employee');
    expect(res.body.user.email).toBe('ali@example.com');
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.access).toBeDefined();
    expect(res.body.refresh).toBeDefined();

    const hash = await app
      .get(DataSource)
      .getRepository(User)
      .createQueryBuilder('u')
      .addSelect('u.password')
      .where('u.email = :e', { e: 'ali@example.com' })
      .getOne();
    expect(hash!.password).not.toBe(body.password);
    expect(hash!.password.startsWith('$2')).toBe(true); // bcrypt
  });

  it('register rejects role escalation attempts', async () => {
    await api()
      .post('/api/v1/auth/register')
      .send({ ...body, email: 'hacker@example.com', role: 'admin' })
      .expect(400);
  });

  it('register rejects duplicate email (case-insensitive) and invalid data', async () => {
    await api().post('/api/v1/auth/register').send({ ...body, email: 'ALI@example.com' }).expect(409);
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ first_name: '', email: 'bad', password: '123' })
      .expect(400);
    expect(Array.isArray(res.body.message)).toBe(true);
  });

  it('login works with correct credentials, fails with wrong ones', async () => {
    const ok = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'ali@example.com', password: 'Secret123' })
      .expect(200);
    expect(ok.body.user.email).toBe('ali@example.com');
    await api()
      .post('/api/v1/auth/login')
      .send({ email: 'ali@example.com', password: 'wrong-pass1' })
      .expect(401);
  });

  it('me requires a token', async () => {
    await api().get('/api/v1/auth/me').expect(401);
    const { token } = await makeUser(app, Role.MANAGER);
    const res = await api().get('/api/v1/auth/me').set(auth(token)).expect(200);
    expect(res.body.role).toBe('manager');
  });

  it('PATCH me cannot change role', async () => {
    const { token } = await makeUser(app, Role.EMPLOYEE);
    await api().patch('/api/v1/auth/me').set(auth(token)).send({ role: 'admin' }).expect(400);
    const res = await api()
      .patch('/api/v1/auth/me')
      .set(auth(token))
      .send({ first_name: 'Yangi' })
      .expect(200);
    expect(res.body.first_name).toBe('Yangi');
    expect(res.body.role).toBe('employee');
  });

  it('refresh rotates tokens; old refresh becomes invalid', async () => {
    const { refresh } = await makeUser(app, Role.EMPLOYEE);
    const r1 = await api().post('/api/v1/auth/token/refresh').send({ refresh }).expect(200);
    expect(r1.body.access).toBeDefined();
    await api().post('/api/v1/auth/token/refresh').send({ refresh }).expect(401);
    await api().post('/api/v1/auth/token/refresh').send({ refresh: r1.body.refresh }).expect(200);
  });

  it('logout revokes the refresh token', async () => {
    const { token, refresh } = await makeUser(app, Role.EMPLOYEE);
    await api().post('/api/v1/auth/logout').set(auth(token)).send({ refresh }).expect(200);
    await api().post('/api/v1/auth/token/refresh').send({ refresh }).expect(401);
  });

  it('deactivated user cannot log in, and existing tokens stop working', async () => {
    const admin = await makeUser(app, Role.ADMIN);
    const emp = await makeUser(app, Role.EMPLOYEE);
    await api().get('/api/v1/auth/me').set(auth(emp.token)).expect(200);

    await api()
      .post(`/api/v1/users/${emp.user.id}/deactivate`)
      .set(auth(admin.token))
      .expect(200);

    await api().get('/api/v1/auth/me').set(auth(emp.token)).expect(401);
    await api()
      .post('/api/v1/auth/login')
      .send({ email: emp.user.email, password: 'Passw0rd123' })
      .expect(401);
    await api().post('/api/v1/auth/token/refresh').send({ refresh: emp.refresh }).expect(401);
  });
});
