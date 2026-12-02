import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TasksService } from '../tasks/tasks.service';
import { User } from '../users/user.entity';
import { TaskComment } from './comment.entity';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(TaskComment) private readonly comments: Repository<TaskComment>,
    private readonly tasks: TasksService,
  ) {}

  /** Anyone who can see the task can read its comments. */
  async list(taskId: string, user: User) {
    await this.tasks.findOne(taskId, user);
    return this.comments.find({
      where: { task_id: taskId },
      relations: { user: true },
      order: { created_at: 'ASC' },
    });
  }

  /** Anyone who can see the task can comment on it. */
  async create(taskId: string, text: string, user: User) {
    await this.tasks.findOne(taskId, user);
    const saved = await this.comments.save(
      this.comments.create({ task_id: taskId, user_id: user.id, comment: text }),
    );
    return this.get(saved.id);
  }

  /** Only the author may edit their comment. */
  async update(id: string, text: string, user: User) {
    const c = await this.get(id);
    if (c.user_id !== user.id) throw new ForbiddenException('Only the author can edit this comment');
    await this.comments.update(id, { comment: text });
    return this.get(id);
  }

  /** Only the author may delete their comment. */
  async remove(id: string, user: User) {
    const c = await this.get(id);
    if (c.user_id !== user.id) {
      throw new ForbiddenException('Only the author can delete this comment');
    }
    await this.comments.delete(id);
  }

  private async get(id: string) {
    const c = await this.comments.findOne({ where: { id }, relations: { user: true } });
    if (!c) throw new NotFoundException('Comment not found');
    return c;
  }
}
