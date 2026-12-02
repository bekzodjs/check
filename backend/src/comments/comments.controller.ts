import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { CommentsService } from './comments.service';
import { CommentDto } from './dto/comment.dto';

@ApiTags('Comments')
@ApiBearerAuth()
@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Get('tasks/:taskId/comments')
  list(@Param('taskId', ParseUUIDPipe) taskId: string, @CurrentUser() user: User) {
    return this.comments.list(taskId, user);
  }

  @Post('tasks/:taskId/comments')
  create(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: CommentDto,
    @CurrentUser() user: User,
  ) {
    return this.comments.create(taskId, dto.comment, user);
  }

  @Patch('comments/:id')
  @ApiOperation({ summary: 'Edit a comment (author only)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommentDto,
    @CurrentUser() user: User,
  ) {
    return this.comments.update(id, dto.comment, user);
  }

  @Delete('comments/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a comment (author only)' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.comments.remove(id, user);
  }
}
