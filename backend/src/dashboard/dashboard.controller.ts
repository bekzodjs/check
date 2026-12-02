import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Counters by role: clients, tasks by status/priority, overdue, users (admin)' })
  summary(@CurrentUser() user: User) {
    return this.dashboard.summary(user);
  }

  @Get('tasks')
  @ApiOperation({ summary: 'Recent, overdue and upcoming tasks + 14-day activity timeline' })
  tasks(@CurrentUser() user: User) {
    return this.dashboard.taskWidgets(user);
  }
}
