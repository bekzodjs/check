/* eslint-disable no-console */
import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { Client } from '../clients/client.entity';
import { TaskComment } from '../comments/comment.entity';
import { Role, TaskPriority, TaskStatus } from '../common/enums';
import { todayISO } from '../common/utils/paginate';
import { Task } from '../tasks/task.entity';
import { User } from '../users/user.entity';
import { buildDataSourceOptions } from './typeorm.config';

/**
 * Idempotent seed:
 *  1. Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD if it doesn't exist.
 *  2. If SEED_DEMO=true and the DB has no clients yet, adds demo users, clients, tasks, comments.
 */
async function run() {
  const ds = await new DataSource(buildDataSourceOptions()).initialize();
  const users = ds.getRepository(User);
  const hash = (p: string) => bcrypt.hash(p, 10);

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@webtexno.uz').toLowerCase();
  let admin = await users.findOne({ where: { email: adminEmail } });
  if (!admin) {
    admin = await users.save(
      users.create({
        first_name: 'Super',
        last_name: 'Admin',
        email: adminEmail,
        password: await hash(process.env.ADMIN_PASSWORD || 'Admin12345'),
        role: Role.ADMIN,
        phone: '+998901234567',
      }),
    );
    console.log(`✔ Admin created: ${adminEmail}`);
  } else {
    console.log(`• Admin already exists: ${adminEmail}`);
  }

  const clientsRepo = ds.getRepository(Client);
  if (process.env.SEED_DEMO !== 'true' || (await clientsRepo.count()) > 0) {
    await ds.destroy();
    return;
  }

  const demoPass = await hash('Demo12345');
  const mk = (first: string, last: string, email: string, role: Role, phone: string) =>
    users.create({ first_name: first, last_name: last, email, role, phone, password: demoPass });
  const [manager, manager2, emp1, emp2, emp3] = await users.save([
    mk('Shoxrux', 'Manager', 'manager@webtexno.uz', Role.MANAGER, '+998901111111'),
    mk('Dilnoza', 'Karimova', 'manager2@webtexno.uz', Role.MANAGER, '+998901111112'),
    mk('Aziz', 'Rahimov', 'employee@webtexno.uz', Role.EMPLOYEE, '+998902222222'),
    mk('Malika', 'Tosheva', 'employee2@webtexno.uz', Role.EMPLOYEE, '+998903333333'),
    mk('Jasur', 'Aliyev', 'employee3@webtexno.uz', Role.EMPLOYEE, '+998904444444'),
  ]);

  const clientData: Array<[string, string, string, User]> = [
    ['Akmal Yusupov', 'Artel Electronics', 'Toshkent, Chilonzor', manager],
    ['Nodira Saidova', 'Uzum Market', 'Toshkent, Yunusobod', manager],
    ['Bobur Qodirov', 'Korzinka', 'Samarqand', manager],
    ['Gulnora Ergasheva', 'Click', 'Toshkent, Mirobod', manager2],
    ['Sardor Nazarov', 'Payme', 'Buxoro', manager2],
    ['Laylo Abdullayeva', 'EPAM Uzbekistan', 'Toshkent, Shayxontohur', admin],
  ];
  const clients = await clientsRepo.save(
    clientData.map(([full_name, company_name, address, creator], i) =>
      clientsRepo.create({
        full_name,
        company_name,
        address,
        phone: `+99890${String(5000000 + i * 1111).padStart(7, '0')}`,
        email: `client${i + 1}@example.com`,
        description: `${company_name} bilan hamkorlik bo'yicha mijoz.`,
        created_by_id: creator.id,
      }),
    ),
  );

  const tasksRepo = ds.getRepository(Task);
  const S = TaskStatus;
  const P = TaskPriority;
  const taskData: Array<[string, number, User, User, TaskStatus, TaskPriority, number]> = [
    ['Tijorat taklifini tayyorlash', 0, emp1, manager, S.NEW, P.HIGH, 3],
    ['Shartnoma loyihasini yuborish', 0, emp1, manager, S.IN_PROGRESS, P.URGENT, -2],
    ['Demo uchrashuv o\'tkazish', 1, emp2, manager, S.COMPLETED, P.MEDIUM, -5],
    ['To\'lov holatini tekshirish', 1, emp1, manager, S.NEW, P.LOW, -1],
    ['Integratsiya talablarini yig\'ish', 2, emp3, manager, S.IN_PROGRESS, P.HIGH, 7],
    ['Hisob-fakturani yangilash', 3, emp2, manager2, S.CANCELLED, P.LOW, -3],
    ['API hujjatlarini yuborish', 3, emp3, manager2, S.NEW, P.MEDIUM, 0],
    ['Texnik qo\'llab-quvvatlash', 4, emp2, manager2, S.IN_PROGRESS, P.URGENT, 1],
    ['Yillik hisobotni tayyorlash', 5, emp1, admin, S.NEW, P.MEDIUM, 10],
    ['Mijoz fikr-mulohazasini yig\'ish', 5, emp3, admin, S.COMPLETED, P.LOW, -7],
  ];
  const tasks = await tasksRepo.save(
    taskData.map(([title, ci, assignee, creator, status, priority, dueOffset]) =>
      tasksRepo.create({
        title,
        description: `${title} — ${clients[ci].company_name} uchun.`,
        client_id: clients[ci].id,
        assigned_to_id: assignee.id,
        created_by_id: creator.id,
        status,
        priority,
        due_date: todayISO(dueOffset),
      }),
    ),
  );

  const commentsRepo = ds.getRepository(TaskComment);
  await commentsRepo.save([
    commentsRepo.create({ task_id: tasks[0].id, user_id: manager.id, comment: 'Iltimos, ertaga tushlikkacha tayyorlang.' }),
    commentsRepo.create({ task_id: tasks[0].id, user_id: emp1.id, comment: 'Qabul qilindi, ishlayapman.' }),
    commentsRepo.create({ task_id: tasks[1].id, user_id: emp1.id, comment: 'Mijoz qo\'shimcha band so\'radi.' }),
  ]);

  console.log('✔ Demo data created (password for demo users: Demo12345)');
  await ds.destroy();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
