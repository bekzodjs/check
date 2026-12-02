import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { Client } from '../clients/client.entity';
import { FINISHED_STATUSES, Role } from '../common/enums';
import { applyOrdering, paginate, todayISO } from '../common/utils/paginate';
import { User } from '../users/user.entity';
import { AssignTaskDto, CreateTaskDto, TasksQueryDto, UpdateTaskDto } from './dto/task.dto';
import { Task } from './task.entity';

/** Overdue = due_date passed AND not completed/cancelled (computed, not a status). */
export function overdueSql(alias = 't') {
  return `(${alias}.due_date < :today AND ${alias}.status NOT IN (:...finished))`;
}
export const overdueParams = () => ({ today: todayISO(), finished: FINISHED_STATUSES });

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /**
   * Row-level visibility:
   *  - admin    → every task
   *  - manager  → tasks they created or tasks of their own clients
   *  - employee → only tasks assigned to them
   */
  scoped(user: User, withRelations = true): SelectQueryBuilder<Task> {
    const qb = this.tasks.createQueryBuilder('t');
    if (withRelations) {
      qb.leftJoinAndSelect('t.client', 'client')
        .leftJoinAndSelect('t.assigned_to', 'assignee')
        .leftJoinAndSelect('t.created_by', 'creator');
    } else {
      qb.leftJoin('t.client', 'client');
    }
    if (user.role === Role.MANAGER) {
      qb.where('(t.created_by_id = :uid OR client.created_by_id = :uid)', { uid: user.id });
    } else if (user.role === Role.EMPLOYEE) {
      qb.where('t.assigned_to_id = :uid', { uid: user.id });
    } else {
      qb.where('1 = 1');
    }
    return qb;
  }

  applyFilters(qb: SelectQueryBuilder<Task>, q: Partial<TasksQueryDto>, user: User) {
    if (q.status) qb.andWhere('t.status = :status', { status: q.status });
    if (q.priority) qb.andWhere('t.priority = :priority', { priority: q.priority });
    if (q.assigned_to) {
      if (q.assigned_to === 'none') qb.andWhere('t.assigned_to_id IS NULL');
      else {
        const id = q.assigned_to === 'me' ? user.id : q.assigned_to;
        if (!/^[0-9a-f-]{36}$/i.test(id)) throw new BadRequestException('assigned_to must be a UUID, "me" or "none"');
        qb.andWhere('t.assigned_to_id = :aid', { aid: id });
      }
    }
    if (q.client) qb.andWhere('t.client_id = :cid', { cid: q.client });
    if (q.due_date) qb.andWhere('t.due_date = :dd', { dd: q.due_date });
    if (q.due_date_from) qb.andWhere('t.due_date >= :ddf', { ddf: q.due_date_from });
    if (q.due_date_to) qb.andWhere('t.due_date <= :ddt', { ddt: q.due_date_to });
    if (q.overdue === true) qb.andWhere(overdueSql(), overdueParams());
    if (q.overdue === false) {
      qb.andWhere(`NOT COALESCE(${overdueSql()}, false)`, overdueParams());
    }
    if (q.search) {
      const s = `%${q.search.trim()}%`;
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('t.title ILIKE :s', { s })
            .orWhere('t.description ILIKE :s', { s })
            .orWhere('client.full_name ILIKE :s', { s }),
        ),
      );
    }
    return qb;
  }

  findAll(user: User, q: TasksQueryDto) {
    const qb = this.applyFilters(this.scoped(user), q, user);
    applyOrdering(
      qb,
      q.ordering,
      {
        title: 't.title',
        status: 't.status',
        priority: 't.priority',
        due_date: 't.due_date',
        created_at: 't.created_at',
        updated_at: 't.updated_at',
      },
      ['t.created_at', 'DESC'],
    );
    return paginate(qb, q.page, q.page_size);
  }

  async findOne(id: string, user: User): Promise<Task> {
    const task = await this.scoped(user).andWhere('t.id = :id', { id }).getOne();
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async create(dto: CreateTaskDto, user: User): Promise<Task> {
    await this.validateClient(dto.client_id, user);
    if (dto.assigned_to_id) await this.validateAssignee(dto.assigned_to_id);
    const saved = await this.tasks.save(
      this.tasks.create({
        ...dto,
        description: dto.description ?? null,
        due_date: dto.due_date ?? null,
        assigned_to_id: dto.assigned_to_id ?? null,
        created_by_id: user.id,
      }),
    );
    return this.findOne(saved.id, user);
  }

  async update(id: string, dto: UpdateTaskDto, user: User): Promise<Task> {
    const task = await this.findOne(id, user);
    this.assertCanManage(task, user);
    if (dto.client_id && dto.client_id !== task.client_id) {
      await this.validateClient(dto.client_id, user);
    }
    if (dto.assigned_to_id && dto.assigned_to_id !== task.assigned_to_id) {
      this.assertClientAlive(task.client);
      await this.validateAssignee(dto.assigned_to_id);
    }
    await this.tasks.update(id, dto);
    return this.findOne(id, user);
  }

  /** Status change: admin, owning manager, or the assigned employee. */
  async changeStatus(id: string, status: Task['status'], user: User): Promise<Task> {
    const task = await this.findOne(id, user); // scope already guarantees employee is the assignee
    if (user.role === Role.MANAGER) this.assertCanManage(task, user);
    await this.tasks.update(id, { status });
    return this.findOne(id, user);
  }

  async assign(id: string, dto: AssignTaskDto, user: User): Promise<Task> {
    const task = await this.findOne(id, user);
    this.assertCanManage(task, user);
    if (dto.assigned_to_id) {
      this.assertClientAlive(task.client);
      await this.validateAssignee(dto.assigned_to_id);
    }
    await this.tasks.update(id, { assigned_to_id: dto.assigned_to_id });
    return this.findOne(id, user);
  }

  async remove(id: string, user: User): Promise<void> {
    const task = await this.findOne(id, user);
    this.assertCanManage(task, user);
    await this.tasks.delete(id);
  }

  // ---------------------------------------------------------------- helpers

  private assertCanManage(task: Task, user: User) {
    if (user.role === Role.ADMIN) return;
    if (
      user.role === Role.MANAGER &&
      (task.created_by_id === user.id || task.client?.created_by_id === user.id)
    ) {
      return;
    }
    throw new ForbiddenException('You are not allowed to manage this task');
  }

  private assertClientAlive(client: Client | undefined) {
    if (!client || client.is_deleted) {
      throw new BadRequestException('Cannot assign a task of a deleted client');
    }
  }

  /** Client must exist, must not be soft-deleted, and a manager may only use their own clients. */
  private async validateClient(clientId: string, user: User): Promise<Client> {
    const client = await this.clients.findOne({ where: { id: clientId } });
    if (!client) throw new BadRequestException('Client not found');
    if (client.is_deleted) throw new BadRequestException('Cannot attach a task to a deleted client');
    if (user.role === Role.MANAGER && client.created_by_id !== user.id) {
      throw new ForbiddenException('You can only create tasks for your own clients');
    }
    return client;
  }

  private async validateAssignee(userId: string): Promise<User> {
    const assignee = await this.users.findOne({ where: { id: userId } });
    if (!assignee) throw new BadRequestException('Assignee not found');
    if (!assignee.is_active) throw new BadRequestException('Cannot assign to a deactivated user');
    if (assignee.role !== Role.EMPLOYEE) {
      throw new BadRequestException('Tasks can only be assigned to employees');
    }
    return assignee;
  }
}
