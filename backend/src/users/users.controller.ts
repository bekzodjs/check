import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { CreateUserDto, UpdateUserDto, UsersQueryDto } from './dto/user.dto';
import { User } from './user.entity';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List users (admin). Filters: role, is_active, search, ordering' })
  findAll(@Query() q: UsersQueryDto) {
    return this.usersService.findAll(q);
  }

  /** Overrides the controller-level admin restriction: managers need this to assign tasks. */
  @Get('assignees')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Active employees available for task assignment (admin, manager)' })
  assignees() {
    return this.usersService.assignees();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a user with any role (admin)' })
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Put(':id')
  replace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: User,
  ) {
    return this.usersService.update(id, dto, actor);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a user, incl. role and is_active (admin)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: User,
  ) {
    return this.usersService.update(id, dto, actor);
  }

  @Post(':id/deactivate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Deactivate a user: they can no longer log in, tokens are revoked' })
  deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: User) {
    return this.usersService.setActive(id, false, actor);
  }

  @Post(':id/activate')
  @HttpCode(200)
  activate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: User) {
    return this.usersService.setActive(id, true, actor);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: User) {
    return this.usersService.remove(id, actor);
  }
}
