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
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { Paginated } from '../common/pagination/pagination';
import { PlaylistDetail } from '../playlists/playlists.mapper';
import {
  BlendDetail,
  BlendInvitePreview,
  BlendPendingInvite,
  BlendSummary,
} from './blends.mapper';
import {
  BlendsService,
  CreateBlendInviteResult,
  CreateBlendResult,
} from './blends.service';
import {
  CreateBlendDto,
  CreateBlendInviteDto,
  MyBlendsQueryDto,
  UpdateBlendDto,
} from './dto/blend.dto';

@Controller()
export class BlendsController {
  constructor(private readonly blends: BlendsService) {}

  @Post('blends')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBlendDto,
  ): Promise<CreateBlendResult> {
    return this.blends.create(user, dto);
  }

  @Get('me/blends')
  listMine(
    @CurrentUser() user: AuthUser,
    @Query() query: MyBlendsQueryDto,
  ): Promise<Paginated<BlendSummary>> {
    return this.blends.listMine(user, query);
  }

  @Get('me/blend-invites')
  listInvites(@CurrentUser() user: AuthUser): Promise<BlendPendingInvite[]> {
    return this.blends.listPendingInvites(user);
  }

  @Post('me/blend-invites/:blendId/accept')
  @HttpCode(200)
  acceptInvite(
    @CurrentUser() user: AuthUser,
    @Param('blendId', ParseUUIDPipe) blendId: string,
  ): Promise<BlendDetail> {
    return this.blends.acceptInvite(user, blendId);
  }

  @Post('me/blend-invites/:blendId/decline')
  @HttpCode(204)
  declineInvite(
    @CurrentUser() user: AuthUser,
    @Param('blendId', ParseUUIDPipe) blendId: string,
  ): Promise<void> {
    return this.blends.declineInvite(user, blendId);
  }

  // Static invite-code routes declared before `:id` routes so Express matches them first.
  @Get('blends/invites/:code')
  previewInvite(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
  ): Promise<BlendInvitePreview> {
    return this.blends.previewInvite(user, code);
  }

  @Post('blends/invites/:code/join')
  @HttpCode(200)
  joinByCode(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
  ): Promise<BlendDetail> {
    return this.blends.joinByCode(user, code);
  }

  @Get('blends/:id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BlendDetail> {
    return this.blends.get(id, user);
  }

  @Patch('blends/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBlendDto,
  ): Promise<BlendDetail> {
    return this.blends.update(user, id, dto);
  }

  @Post('blends/:id/invites')
  createInvite(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateBlendInviteDto,
  ): Promise<CreateBlendInviteResult> {
    return this.blends.createInvite(user, id, dto);
  }

  @Post('blends/:id/refresh')
  @HttpCode(200)
  refresh(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BlendDetail> {
    return this.blends.refresh(user, id);
  }

  @Post('blends/:id/export-mixtape')
  exportMixtape(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PlaylistDetail> {
    return this.blends.exportAsMixtape(user, id);
  }

  @Delete('blends/:id/members/me')
  @HttpCode(204)
  leave(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.blends.leave(user, id);
  }
}
