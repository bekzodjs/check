import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientsService } from '../clients/clients.service';
import { FINISHED_STATUSES, Role, TaskPriority, TaskStatus } from '../common/enums';
import { todayISO } from '../common/utils/paginate';
import { overdueParams, overdueSql, TasksService } from '../tasks/tasks.service';
import { User } from '../users/user.entity';

function zeroMap<T extends string>(values: T[]): Record<T, number> {
  return Object.fromEntries(values.map((v) => [v, 0])) as Record<T, number>;
}

/** Every number here is computed over the caller's visible data only (same scoping as the list APIs). */
@Injectable()
export class DashboardService {
  constructor(
    private readonly tasks: TasksService,
    private readonly clients: ClientsService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async summary(user: User) {
    const byStatus = zeroMap(Object.values(TaskStatus));
    const byPriority = zeroMap(Object.values(TaskPriority));

    const [statusRows, priorityRows, overdue, dueToday, clientsTotal] = await Promise.all([
      this.tasks
        .scoped(user, false)
        .select('t.status', 'key')
        .addSelect('COUNT(*)::int', 'count')
        .groupBy('t.status')
        .getRawMany<{ key: TaskStatus; count: number }>(),
      this.tasks
        .scoped(user, false)
        .select('t.priority', 'key')
        .addSelect('COUNT(*)::int', 'count')
        .groupBy('t.priority')
        .getRawMany<{ key: TaskPriority; count: number }>(),
      this.tasks.scoped(user, false).andWhere(overdueSql(), overdueParams()).getCount(),
      this.tasks
        .scoped(user, false)
        .andWhere('t.due_date = :today AND t.status NOT IN (:...finished)', overdueParams())
        .getCount(),
      this.clients.scoped(user).getCount(),
    ]);
    statusRows.forEach((r) => (byStatus[r.key] = Number(r.count)));
    priorityRows.forEach((r) => (byPriority[r.key] = Number(r.count)));
    const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

    const result: Record<string, unknown> = {
      role: user.role,
      clients_total: clientsTotal,
      tasks_total: total,
      tasks_by_status: byStatus,
      tasks_by_priority: byPriority,
      tasks_overdue: overdue,
      tasks_due_today: dueToday,
      tasks_active: byStatus.new + byStatus.in_progress,
      completion_rate: total ? Math.round((byStatus.completed / total) * 100) : 0,
    };

    if (user.role === Role.ADMIN) {
      const rows = await this.users
        .createQueryBuilder('u')
        .select('u.role', 'role')
        .addSelect('COUNT(*)::int', 'count')
        .addSelect('SUM(CASE WHEN u.is_active THEN 1 ELSE 0 END)::int', 'active')
        .groupBy('u.role')
        .getRawMany<{ role: Role; count: number; active: number }>();
      const byRole = zeroMap(Object.values(Role));
      let active = 0;
      rows.forEach((r) => {
        byRole[r.role] = Number(r.count);
        active += Number(r.active);
      });
      const usersTotal = Object.values(byRole).reduce((a, b) => a + b, 0);
      result.users = { total: usersTotal, active, inactive: usersTotal - active, by_role: byRole };
    }
    return result;
  }

  async taskWidgets(user: User) {
    const today = todayISO();
    const in7 = todayISO(7);
    const from = todayISO(-13);

    const [recent, overdue, upcoming, created, completed] = await Promise.all([
      this.tasks.scoped(user).orderBy('t.created_at', 'DESC').take(5).getMany(),
      this.tasks
        .scoped(user)
        .andWhere(overdueSql(), overdueParams())
        .orderBy('t.due_date', 'ASC')
        .take(10)
        .getMany(),
      this.tasks
        .scoped(user)
        .andWhere('t.due_date >= :today AND t.due_date <= :in7', { today, in7 })
        .andWhere('t.status NOT IN (:...finished)', { finished: FINISHED_STATUSES })
        .orderBy('t.due_date', 'ASC')
        .take(10)
        .getMany(),
      this.tasks
        .scoped(user, false)
        .select("TO_CHAR(t.created_at, 'YYYY-MM-DD')", 'day')
        .addSelect('COUNT(*)::int', 'count')
        .andWhere('t.created_at >= :from', { from })
        .groupBy('day')
        .getRawMany<{ day: string; count: number }>(),
      this.tasks
        .scoped(user, false)
        .select("TO_CHAR(t.updated_at, 'YYYY-MM-DD')", 'day')
        .addSelect('COUNT(*)::int', 'count')
        .andWhere('t.status = :done', { done: TaskStatus.COMPLETED })
        .andWhere('t.updated_at >= :from', { from })
        .groupBy('day')
        .getRawMany<{ day: string; count: number }>(),
    ]);

    // 14-day series for the activity chart (days without data are 0).
    const timeline = Array.from({ length: 14 }, (_, i) => {
      const day = todayISO(i - 13);
      return {
        date: day,
        created: Number(created.find((r) => r.day === day)?.count ?? 0),
        completed: Number(completed.find((r) => r.day === day)?.count ?? 0),
      };
    });

    return { recent, overdue, upcoming, timeline };
  }
}
