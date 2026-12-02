import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { Role } from '../src/common/enums';
import { todayISO } from '../src/common/utils/paginate';
import { auth, createApp, makeUser } from './helpers';

type Session = Awaited<ReturnType<typeof makeUser>>;

describe('RBAC, CRUD & business rules (e2e)', () => {
  let app: INestApplication<App>;
  let admin: Session;
  let manager: Session;
  let manager2: Session;
  let emp: Session;
  let emp2: Session;
  const api = () => request(app.getHttpServer());

  const newClient = (s: Session, extra: Record<string, unknown> = {}) =>
    api()
      .post('/api/v1/clients')
      .set(auth(s.token))
      .send({ full_name: 'Test Mijoz', phone: '+998901112233', company_name: 'Acme', ...extra });

  const newTask = (s: Session, clientId: string, extra: Record<string, unknown> = {}) =>
    api()
      .post('/api/v1/tasks')
      .set(auth(s.token))
      .send({ title: 'Qo‘ng‘iroq qilish', client_id: clientId, ...extra });

  beforeAll(async () => {
    app = await createApp();
    admin = await makeUser(app, Role.ADMIN);
    manager = await makeUser(app, Role.MANAGER);
    manager2 = await makeUser(app, Role.MANAGER);
    emp = await makeUser(app, Role.EMPLOYEE);
    emp2 = await makeUser(app, Role.EMPLOYEE);
  });
  afterAll(async () => {
    await app.close();
  });

  // ------------------------------------------------------------------ users
  describe('Users (admin only)', () => {
    it('non-admins get 403', async () => {
      await api().get('/api/v1/users').set(auth(manager.token)).expect(403);
      await api().get('/api/v1/users').set(auth(emp.token)).expect(403);
      await api()
        .post('/api/v1/users')
        .set(auth(manager.token))
        .send({ first_name: 'X', last_name: 'Y', email: 'x@y.uz', password: 'Passw0rd1' })
        .expect(403);
    });

    it('admin CRUD: create with role, update role, list with filter, delete', async () => {
      const created = await api()
        .post('/api/v1/users')
        .set(auth(admin.token))
        .send({
          first_name: 'New',
          last_name: 'Manager',
          email: 'newmgr@test.uz',
          password: 'Passw0rd1',
          role: 'manager',
        })
        .expect(201);
      expect(created.body.role).toBe('manager');
      expect(created.body.password).toBeUndefined();

      const upd = await api()
        .patch(`/api/v1/users/${created.body.id}`)
        .set(auth(admin.token))
        .send({ role: 'employee' })
        .expect(200);
      expect(upd.body.role).toBe('employee');

      const list = await api()
        .get('/api/v1/users?role=manager&page_size=50')
        .set(auth(admin.token))
        .expect(200);
      expect(list.body.results.every((u: { role: string }) => u.role === 'manager')).toBe(true);
      expect(list.body).toHaveProperty('count');

      await api().delete(`/api/v1/users/${created.body.id}`).set(auth(admin.token)).expect(204);
      await api().get(`/api/v1/users/${created.body.id}`).set(auth(admin.token)).expect(404);
    });

    it('admin cannot deactivate or demote themselves', async () => {
      await api()
        .post(`/api/v1/users/${admin.user.id}/deactivate`)
        .set(auth(admin.token))
        .expect(400);
      await api()
        .patch(`/api/v1/users/${admin.user.id}`)
        .set(auth(admin.token))
        .send({ role: 'employee' })
        .expect(400);
    });

    it('managers can list assignees (active employees only)', async () => {
      const res = await api().get('/api/v1/users/assignees').set(auth(manager.token)).expect(200);
      expect(res.body.every((u: { role: string }) => u.role === 'employee')).toBe(true);
      await api().get('/api/v1/users/assignees').set(auth(emp.token)).expect(403);
    });
  });

  // ---------------------------------------------------------------- clients
  describe('Clients', () => {
    it('employee cannot create clients', async () => {
      await newClient(emp).expect(403);
    });

    it('validates input', async () => {
      await newClient(manager, { phone: 'abc', email: 'not-an-email' }).expect(400);
    });

    it('manager sees only own clients; admin sees all', async () => {
      const a = (await newClient(manager, { full_name: 'Manager1 Client' }).expect(201)).body;
      const b = (await newClient(manager2, { full_name: 'Manager2 Client' }).expect(201)).body;

      const m1 = await api().get('/api/v1/clients?page_size=100').set(auth(manager.token)).expect(200);
      const ids = m1.body.results.map((c: { id: string }) => c.id);
      expect(ids).toContain(a.id);
      expect(ids).not.toContain(b.id);

      await api().get(`/api/v1/clients/${b.id}`).set(auth(manager.token)).expect(404);
      await api().patch(`/api/v1/clients/${b.id}`).set(auth(manager.token)).send({ full_name: 'Hack' }).expect(404);

      const all = await api().get('/api/v1/clients?page_size=100').set(auth(admin.token)).expect(200);
      const allIds = all.body.results.map((c: { id: string }) => c.id);
      expect(allIds).toEqual(expect.arrayContaining([a.id, b.id]));
    });

    it('search, ordering and pagination', async () => {
      await newClient(manager, { full_name: 'Zafar Unique', email: 'zafar@unique.uz' }).expect(201);
      const s = await api().get('/api/v1/clients?search=unique.uz').set(auth(manager.token)).expect(200);
      expect(s.body.count).toBe(1);
      expect(s.body.results[0].full_name).toBe('Zafar Unique');

      const p = await api()
        .get('/api/v1/clients?page=1&page_size=1&ordering=full_name')
        .set(auth(manager.token))
        .expect(200);
      expect(p.body.results).toHaveLength(1);
      expect(p.body.total_pages).toBeGreaterThan(1);

      await api().get('/api/v1/clients?ordering=password').set(auth(manager.token)).expect(400);
    });

    it('update and soft delete', async () => {
      const c = (await newClient(manager).expect(201)).body;
      const upd = await api()
        .patch(`/api/v1/clients/${c.id}`)
        .set(auth(manager.token))
        .send({ company_name: 'Yangi MChJ' })
        .expect(200);
      expect(upd.body.company_name).toBe('Yangi MChJ');

      await api().delete(`/api/v1/clients/${c.id}`).set(auth(manager.token)).expect(204);
      await api().get(`/api/v1/clients/${c.id}`).set(auth(manager.token)).expect(404);
    });
  });

  // ------------------------------------------------------------------ tasks
  describe('Tasks', () => {
    let clientId: string;
    let taskId: string;

    beforeAll(async () => {
      clientId = (await newClient(manager, { full_name: 'Task Client' })).body.id;
    });

    it('employee cannot create tasks', async () => {
      await newTask(emp, clientId).expect(403);
    });

    it('manager cannot create tasks for other managers\' clients', async () => {
      await newTask(manager2, clientId).expect(403);
    });

    it('manager creates and assigns a task', async () => {
      const res = await newTask(manager, clientId, {
        assigned_to_id: emp.user.id,
        priority: 'high',
        due_date: todayISO(3),
      }).expect(201);
      taskId = res.body.id;
      expect(res.body.status).toBe('new');
      expect(res.body.assigned_to.id).toBe(emp.user.id);
      expect(res.body.is_overdue).toBe(false);
    });

    it('cannot assign to non-employee or inactive users', async () => {
      await newTask(manager, clientId, { assigned_to_id: manager2.user.id }).expect(400);
    });

    it('employee sees only tasks assigned to them', async () => {
      await newTask(manager, clientId, { title: 'Other', assigned_to_id: emp2.user.id }).expect(201);
      const res = await api().get('/api/v1/tasks?page_size=100').set(auth(emp.token)).expect(200);
      expect(res.body.results.length).toBeGreaterThan(0);
      expect(
        res.body.results.every((t: { assigned_to: { id: string } }) => t.assigned_to.id === emp.user.id),
      ).toBe(true);
    });

    it('employee changes status of own task, but not of others; cannot edit fields', async () => {
      const r = await api()
        .patch(`/api/v1/tasks/${taskId}/status`)
        .set(auth(emp.token))
        .send({ status: 'in_progress' })
        .expect(200);
      expect(r.body.status).toBe('in_progress');

      await api()
        .patch(`/api/v1/tasks/${taskId}/status`)
        .set(auth(emp2.token))
        .send({ status: 'completed' })
        .expect(404);
      await api().patch(`/api/v1/tasks/${taskId}`).set(auth(emp.token)).send({ title: 'x' }).expect(403);
      await api()
        .patch(`/api/v1/tasks/${taskId}/status`)
        .set(auth(emp.token))
        .send({ status: 'overdue' })
        .expect(400);
    });

    it('assign endpoint (manager) and reassignment visibility', async () => {
      await api()
        .patch(`/api/v1/tasks/${taskId}/assign`)
        .set(auth(emp.token))
        .send({ assigned_to_id: emp2.user.id })
        .expect(403);
      const r = await api()
        .patch(`/api/v1/tasks/${taskId}/assign`)
        .set(auth(manager.token))
        .send({ assigned_to_id: emp2.user.id })
        .expect(200);
      expect(r.body.assigned_to.id).toBe(emp2.user.id);
      await api().get(`/api/v1/tasks/${taskId}`).set(auth(emp.token)).expect(404);
      await api().get(`/api/v1/tasks/${taskId}`).set(auth(emp2.token)).expect(200);
    });

    it('filters: status, priority, overdue, search', async () => {
      await newTask(manager, clientId, {
        title: 'Eski vazifa',
        assigned_to_id: emp.user.id,
        due_date: todayISO(-2),
        priority: 'urgent',
      }).expect(201);
      await newTask(manager, clientId, {
        title: 'Eski lekin bajarilgan',
        due_date: todayISO(-2),
        status: 'completed',
      }).expect(201);

      const overdue = await api().get('/api/v1/tasks?overdue=true').set(auth(manager.token)).expect(200);
      expect(overdue.body.results.map((t: { title: string }) => t.title)).toEqual(['Eski vazifa']);
      expect(overdue.body.results[0].is_overdue).toBe(true);

      const urgent = await api().get('/api/v1/tasks?priority=urgent').set(auth(manager.token)).expect(200);
      expect(urgent.body.count).toBe(1);

      const completed = await api().get('/api/v1/tasks?status=completed').set(auth(manager.token)).expect(200);
      expect(completed.body.results[0].is_overdue).toBe(false);

      const search = await api().get('/api/v1/tasks?search=eski').set(auth(manager.token)).expect(200);
      expect(search.body.count).toBe(2);
    });

    it('a deleted client cannot receive tasks', async () => {
      const c = (await newClient(manager)).body;
      const t = (await newTask(manager, c.id).expect(201)).body;
      await api().delete(`/api/v1/clients/${c.id}`).set(auth(manager.token)).expect(204);
      await newTask(manager, c.id).expect(400);
      await api()
        .patch(`/api/v1/tasks/${t.id}/assign`)
        .set(auth(manager.token))
        .send({ assigned_to_id: emp.user.id })
        .expect(400);
    });

    it('other manager cannot see/delete the task; owner can delete', async () => {
      const t = (await newTask(manager, clientId)).body;
      await api().delete(`/api/v1/tasks/${t.id}`).set(auth(manager2.token)).expect(404);
      await api().delete(`/api/v1/tasks/${t.id}`).set(auth(emp.token)).expect(403);
      await api().delete(`/api/v1/tasks/${t.id}`).set(auth(manager.token)).expect(204);
    });
  });

  // --------------------------------------------------------------- comments
  describe('Comments', () => {
    it('visible-task users comment; only the author edits/deletes', async () => {
      const clientId = (await newClient(manager)).body.id;
      const task = (await newTask(manager, clientId, { assigned_to_id: emp.user.id })).body;

      const c = await api()
        .post(`/api/v1/tasks/${task.id}/comments`)
        .set(auth(emp.token))
        .send({ comment: 'Boshladim' })
        .expect(201);
      expect(c.body.user.id).toBe(emp.user.id);

      await api()
        .post(`/api/v1/tasks/${task.id}/comments`)
        .set(auth(emp2.token))
        .send({ comment: 'Begona' })
        .expect(404);

      const list = await api().get(`/api/v1/tasks/${task.id}/comments`).set(auth(manager.token)).expect(200);
      expect(list.body).toHaveLength(1);

      await api()
        .patch(`/api/v1/comments/${c.body.id}`)
        .set(auth(manager.token))
        .send({ comment: 'Edit' })
        .expect(403);
      await api().delete(`/api/v1/comments/${c.body.id}`).set(auth(admin.token)).expect(403);

      const e = await api()
        .patch(`/api/v1/comments/${c.body.id}`)
        .set(auth(emp.token))
        .send({ comment: 'Tahrirlandi' })
        .expect(200);
      expect(e.body.comment).toBe('Tahrirlandi');
      await api().delete(`/api/v1/comments/${c.body.id}`).set(auth(emp.token)).expect(204);
    });
  });

  // -------------------------------------------------------------- dashboard
  describe('Dashboard', () => {
    it('returns role-scoped statistics', async () => {
      const a = await api().get('/api/v1/dashboard/summary').set(auth(admin.token)).expect(200);
      expect(a.body.users).toBeDefined();
      expect(a.body.tasks_by_status).toHaveProperty('in_progress');

      const m = await api().get('/api/v1/dashboard/summary').set(auth(manager.token)).expect(200);
      expect(m.body.users).toBeUndefined();
      expect(m.body.tasks_total).toBeLessThanOrEqual(a.body.tasks_total);
      expect(m.body.tasks_overdue).toBeGreaterThanOrEqual(1);

      const e = await api().get('/api/v1/dashboard/summary').set(auth(emp.token)).expect(200);
      const empTasks = await api().get('/api/v1/tasks').set(auth(emp.token)).expect(200);
      expect(e.body.tasks_total).toBe(empTasks.body.count);

      const w = await api().get('/api/v1/dashboard/tasks').set(auth(manager.token)).expect(200);
      expect(w.body.timeline).toHaveLength(14);
      expect(Array.isArray(w.body.overdue)).toBe(true);
    });
  });
});
