import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { Paginated } from '../common/pagination/pagination';
import { AdminUsersService } from './admin-users.service';
import { AdminUser, PlatformStats, Report } from './admin.mapper';
import {
  AdminUsersQueryDto,
  CreateReportDto,
  ReportQueryDto,
  ResolveReportDto,
  SuspendUserDto,
} from './dto/admin.dto';
import { ReportsService } from './reports.service';

@Controller()
export class AdminController {
  constructor(
    private readonly reports: ReportsService,
    private readonly users: AdminUsersService,
  ) {}

  /** Any logged-in user can report a track, album or playlist they can see. */
  @Post('reports')
  createReport(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReportDto,
  ): Promise<Report> {
    return this.reports.create(user, dto);
  }

  @Roles('ADMIN')
  @Get('admin/reports')
  listReports(@Query() query: ReportQueryDto): Promise<Paginated<Report>> {
    return this.reports.list(query);
  }

  @Roles('ADMIN')
  @Patch('admin/reports/:id')
  resolveReport(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveReportDto,
  ): Promise<Report> {
    return this.reports.resolve(admin, id, dto);
  }

  @Roles('ADMIN')
  @Get('admin/users')
  listUsers(@Query() query: AdminUsersQueryDto): Promise<Paginated<AdminUser>> {
    return this.users.list(query);
  }

  @Roles('ADMIN')
  @Patch('admin/users/:id')
  setSuspended(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SuspendUserDto,
  ): Promise<AdminUser> {
    return this.users.setSuspended(admin, id, dto.suspended);
  }

  @Roles('ADMIN')
  @Get('admin/stats')
  stats(): Promise<PlatformStats> {
    return this.users.stats();
  }
}
