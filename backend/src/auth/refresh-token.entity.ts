import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { User } from '../users/user.entity';

/**
 * Every issued refresh token is tracked by its `jti`.
 * Logout / rotation / user deactivation revoke the row, which makes the token unusable.
 */
@Entity('refresh_tokens')
export class RefreshToken {
  /** JWT ID (jti claim) */
  @PrimaryColumn('uuid')
  id: string;

  @Index()
  @Column('uuid')
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ default: false })
  revoked: boolean;

  @Column({ type: 'timestamptz' })
  expires_at: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
