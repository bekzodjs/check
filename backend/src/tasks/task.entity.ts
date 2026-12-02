import {
  AfterLoad,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Client } from '../clients/client.entity';
import { FINISHED_STATUSES, TaskPriority, TaskStatus } from '../common/enums';
import { todayISO } from '../common/utils/paginate';
import { User } from '../users/user.entity';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Index()
  @Column('uuid')
  client_id: string;

  @ManyToOne(() => Client, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'client_id' })
  client: Client;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  assigned_to_id: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assigned_to_id' })
  assigned_to: User | null;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  created_by_id: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  created_by: User | null;

  @Index()
  @Column({ type: 'enum', enum: TaskStatus, enumName: 'task_status', default: TaskStatus.NEW })
  status: TaskStatus;

  @Index()
  @Column({
    type: 'enum',
    enum: TaskPriority,
    enumName: 'task_priority',
    default: TaskPriority.MEDIUM,
  })
  priority: TaskPriority;

  /** Stored as DATE; returned as "YYYY-MM-DD" string. */
  @Index()
  @Column({ type: 'date', nullable: true })
  due_date: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  /**
   * Overdue is NOT a status: it is computed — due_date has passed and the task is not finished.
   */
  is_overdue: boolean;

  @AfterLoad()
  computeOverdue() {
    this.is_overdue =
      !!this.due_date && this.due_date < todayISO() && !FINISHED_STATUSES.includes(this.status);
  }
}
