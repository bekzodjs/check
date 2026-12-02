import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { RefreshToken } from '../auth/refresh-token.entity';
import { Role } from '../common/enums';
import { applyOrdering, paginate } from '../common/utils/paginate';
import { CreateUserDto, UpdateUserDto, UsersQueryDto } from './dto/user.dto';
import { User } from './user.entity';

export const BCRYPT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
  ) {}

  hashPassword(raw: string) {
    return bcrypt.hash(raw, BCRYPT_ROUNDS);
  }

  async findAll(q: UsersQueryDto) {
    const qb = this.users.createQueryBuilder('u');
    if (q.role) qb.andWhere('u.role = :role', { role: q.role });
    if (q.is_active !== undefined) qb.andWhere('u.is_active = :a', { a: q.is_active });
    if (q.search) {
      qb.andWhere(
        "(u.first_name ILIKE :s OR u.last_name ILIKE :s OR u.email ILIKE :s OR u.phone ILIKE :s OR CONCAT(u.first_name, ' ', u.last_name) ILIKE :s)",
        { s: `%${q.search.trim()}%` },
      );
    }
    applyOrdering(
      qb,
      q.ordering,
      {
        first_name: 'u.first_name',
        last_name: 'u.last_name',
        email: 'u.email',
        role: 'u.role',
        created_at: 'u.created_at',
      },
      ['u.created_at', 'DESC'],
    );
    return paginate(qb, q.page, q.page_size);
  }

  /** Active employees: used by admins/managers when assigning tasks. */
  assignees() {
    return this.users.find({
      where: { role: Role.EMPLOYEE, is_active: true },
      order: { first_name: 'ASC', last_name: 'ASC' },
    });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  findByEmailWithPassword(email: string) {
    return this.users
      .createQueryBuilder('u')
      .addSelect('u.password')
      .where('LOWER(u.email) = LOWER(:email)', { email: email.trim() })
      .getOne();
  }

  async create(dto: CreateUserDto): Promise<User> {
    await this.ensureEmailFree(dto.email);
    const entity = this.users.create({
      ...dto,
      role: dto.role ?? Role.EMPLOYEE,
      is_active: dto.is_active ?? true,
      phone: dto.phone ?? null,
      password: await this.hashPassword(dto.password),
    });
    const saved = await this.users.save(entity);
    return this.findOne(saved.id); // re-read so the password hash is never returned
  }

  async update(id: string, dto: UpdateUserDto, actor?: User): Promise<User> {
    const user = await this.findOne(id);
    if (actor && actor.id === id) {
      if (dto.role && dto.role !== user.role) {
        throw new BadRequestException('You cannot change your own role');
      }
      if (dto.is_active === false) {
        throw new BadRequestException('You cannot deactivate yourself');
      }
    }
    if (dto.email && dto.email !== user.email) await this.ensureEmailFree(dto.email, id);

    const patch: Partial<User> = { ...dto } as Partial<User>;
    if (dto.password) patch.password = await this.hashPassword(dto.password);
    await this.users.update(id, patch);
    if (dto.is_active === false) await this.revokeAllTokens(id);
    return this.findOne(id);
  }

  async setActive(id: string, isActive: boolean, actor: User): Promise<User> {
    if (actor.id === id && !isActive) {
      throw new BadRequestException('You cannot deactivate yourself');
    }
    await this.findOne(id);
    await this.users.update(id, { is_active: isActive });
    if (!isActive) await this.revokeAllTokens(id);
    return this.findOne(id);
  }

  async remove(id: string, actor: User): Promise<void> {
    if (actor.id === id) throw new BadRequestException('You cannot delete yourself');
    const user = await this.findOne(id);
    await this.users.remove(user);
  }

  revokeAllTokens(userId: string) {
    return this.tokens.update({ user_id: userId, revoked: false }, { revoked: true });
  }

  private async ensureEmailFree(email: string, exceptId?: string) {
    const existing = await this.users
      .createQueryBuilder('u')
      .where('LOWER(u.email) = LOWER(:email)', { email })
      .getOne();
    if (existing && existing.id !== exceptId) {
      throw new ConflictException('A user with this email already exists');
    }
  }
}
