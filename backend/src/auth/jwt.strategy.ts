import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';

export interface AccessPayload {
  sub: string;
  role: string;
  type: 'access';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_SECRET || 'change-me-access',
    });
  }

  /**
   * The user is re-loaded on every request so that role changes and
   * deactivation take effect immediately, even for already-issued tokens.
   */
  async validate(payload: AccessPayload): Promise<User> {
    if (payload.type !== 'access') throw new UnauthorizedException('Invalid token type');
    const user = await this.users.findOne({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('User not found');
    if (!user.is_active) throw new UnauthorizedException('User account is deactivated');
    return user;
  }
}
