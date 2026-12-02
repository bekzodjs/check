import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { Role } from '../common/enums';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { LoginDto, PatchMeDto, RegisterDto } from './dto/auth.dto';
import { RefreshToken } from './refresh-token.entity';

interface RefreshPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

/** Parses "15m", "7d", "3600" into seconds. */
function toSeconds(value: string): number {
  const m = /^(\d+)([smhd]?)$/.exec(value.trim());
  if (!m) return 900;
  const n = Number(m[1]);
  return n * ({ s: 1, m: 60, h: 3600, d: 86400 } as Record<string, number>)[m[2] || 's'];
}

@Injectable()
export class AuthService {
  private readonly accessTtl = toSeconds(process.env.JWT_ACCESS_TTL || '15m');
  private readonly refreshTtl = toSeconds(process.env.JWT_REFRESH_TTL || '7d');
  private readonly accessSecret = process.env.JWT_ACCESS_SECRET || 'change-me-access';
  private readonly refreshSecret = process.env.JWT_REFRESH_SECRET || 'change-me-refresh';

  constructor(
    private readonly usersService: UsersService,
    private readonly jwt: JwtService,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto) {
    // Role is forced on the server: public sign-up always creates an employee.
    const user = await this.usersService.create({ ...dto, role: Role.EMPLOYEE, is_active: true });
    return { user, ...(await this.issueTokens(user)) };
  }

  async login(dto: LoginDto) {
    const found = await this.usersService.findByEmailWithPassword(dto.email);
    // Same message for unknown email and wrong password (no user enumeration).
    if (!found || !(await bcrypt.compare(dto.password, found.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!found.is_active) throw new UnauthorizedException('User account is deactivated');
    const user = await this.usersService.findOne(found.id);
    return { user, ...(await this.issueTokens(user)) };
  }

  /** Refresh-token rotation: the old token is revoked and a new pair is issued. */
  async refresh(token: string) {
    const payload = await this.verifyRefresh(token);
    const row = await this.tokens.findOne({ where: { id: payload.jti } });
    if (!row || row.revoked || row.expires_at < new Date()) {
      throw new UnauthorizedException('Refresh token is invalid or revoked');
    }
    const user = await this.usersService.findOne(payload.sub).catch(() => null);
    if (!user || !user.is_active) {
      throw new UnauthorizedException('User account is deactivated');
    }
    await this.tokens.update(row.id, { revoked: true });
    return this.issueTokens(user);
  }

  async logout(token: string, user: User) {
    const payload = await this.verifyRefresh(token);
    if (payload.sub !== user.id) throw new UnauthorizedException('Token does not belong to you');
    await this.tokens.update({ id: payload.jti }, { revoked: true });
    return { detail: 'Logged out successfully' };
  }

  async updateMe(user: User, dto: PatchMeDto) {
    return this.usersService.update(user.id, dto);
  }

  private async verifyRefresh(token: string): Promise<RefreshPayload> {
    try {
      const payload = await this.jwt.verifyAsync<RefreshPayload>(token, {
        secret: this.refreshSecret,
      });
      if (payload.type !== 'refresh') throw new Error('wrong type');
      return payload;
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }
  }

  private async issueTokens(user: User) {
    const jti = randomUUID();
    const [access, refresh] = await Promise.all([
      this.jwt.signAsync(
        { sub: user.id, role: user.role, type: 'access' },
        { secret: this.accessSecret, expiresIn: this.accessTtl },
      ),
      this.jwt.signAsync(
        { sub: user.id, jti, type: 'refresh' },
        { secret: this.refreshSecret, expiresIn: this.refreshTtl },
      ),
    ]);
    await this.tokens.insert({
      id: jti,
      user_id: user.id,
      expires_at: new Date(Date.now() + this.refreshTtl * 1000),
    });
    return { access, refresh, access_expires_in: this.accessTtl };
  }
}
