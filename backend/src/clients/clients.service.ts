import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { Role } from '../common/enums';
import { applyOrdering, paginate } from '../common/utils/paginate';
import { User } from '../users/user.entity';
import { Client } from './client.entity';
import { ClientsQueryDto, CreateClientDto, UpdateClientDto } from './dto/client.dto';

@Injectable()
export class ClientsService {
  constructor(@InjectRepository(Client) private readonly clients: Repository<Client>) {}

  /**
   * Row-level visibility:
   *  - admin    → every (non-deleted) client
   *  - manager  → clients they created
   *  - employee → read-only: clients of the tasks assigned to them
   */
  scoped(user: User): SelectQueryBuilder<Client> {
    const qb = this.clients
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.created_by', 'creator')
      .where('c.is_deleted = false');
    if (user.role === Role.MANAGER) {
      qb.andWhere('c.created_by_id = :uid', { uid: user.id });
    } else if (user.role === Role.EMPLOYEE) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM tasks t WHERE t.client_id = c.id AND t.assigned_to_id = :uid)',
        { uid: user.id },
      );
    }
    return qb;
  }

  findAll(user: User, q: ClientsQueryDto) {
    const qb = this.scoped(user);
    if (q.search) {
      const s = `%${q.search.trim()}%`;
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('c.full_name ILIKE :s', { s })
            .orWhere('c.phone ILIKE :s', { s })
            .orWhere('c.email ILIKE :s', { s })
            .orWhere('c.company_name ILIKE :s', { s }),
        ),
      );
    }
    if (q.company_name) qb.andWhere('c.company_name ILIKE :cn', { cn: `%${q.company_name}%` });
    if (q.created_by && user.role === Role.ADMIN) {
      qb.andWhere('c.created_by_id = :cb', { cb: q.created_by });
    }
    if (q.created_from) qb.andWhere('c.created_at >= :from', { from: q.created_from });
    if (q.created_to) {
      qb.andWhere("c.created_at < (CAST(:to AS date) + INTERVAL '1 day')", { to: q.created_to });
    }
    applyOrdering(
      qb,
      q.ordering,
      {
        full_name: 'c.full_name',
        company_name: 'c.company_name',
        email: 'c.email',
        created_at: 'c.created_at',
        updated_at: 'c.updated_at',
      },
      ['c.created_at', 'DESC'],
    );
    return paginate(qb, q.page, q.page_size);
  }

  async findOne(id: string, user: User): Promise<Client> {
    const client = await this.scoped(user).andWhere('c.id = :id', { id }).getOne();
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async create(dto: CreateClientDto, user: User): Promise<Client> {
    const saved = await this.clients.save(this.clients.create({ ...dto, created_by_id: user.id }));
    return this.findOne(saved.id, user);
  }

  async update(id: string, dto: UpdateClientDto, user: User): Promise<Client> {
    const client = await this.findOne(id, user);
    this.assertCanWrite(client, user);
    await this.clients.update(id, dto);
    return this.findOne(id, user);
  }

  /** Soft delete: the row stays for history, but disappears from the API and can't get new tasks. */
  async remove(id: string, user: User): Promise<void> {
    const client = await this.findOne(id, user);
    this.assertCanWrite(client, user);
    await this.clients.update(id, { is_deleted: true });
  }

  private assertCanWrite(client: Client, user: User) {
    if (user.role === Role.ADMIN) return;
    if (user.role === Role.MANAGER && client.created_by_id === user.id) return;
    throw new ForbiddenException('You can only modify your own clients');
  }
}
