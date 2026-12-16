import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Patch,
  Post,
  UploadedFile,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { ApiFile } from '../common/decorators/api-file.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { LIMITS } from '../common/files/detect-file-type';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { requireFile, UploadedFileLike } from '../catalog/upload-utils';
import {
  CreateArtistProfileDto,
  DeleteAccountDto,
  UpdateMeDto,
} from './dto/me.dto';
import { Me } from './users.mapper';
import { UsersService } from './users.service';

@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto): Promise<Me> {
    return this.users.update(user.id, dto);
  }

  /** Also clears the refresh cookie; the account and its sessions are gone. */
  @Delete()
  @HttpCode(204)
  async deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body() dto: DeleteAccountDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.users.deleteAccount(user.id, dto.password);
    res.clearCookie('ritmo_rt', { path: '/api/auth' });
  }

  @Post('avatar')
  @ApiFile('file')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: LIMITS.avatar } }),
  )
  uploadAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: UploadedFileLike | undefined,
  ): Promise<Me> {
    return this.users.uploadAvatar(user.id, requireFile(file));
  }

  // Admins are seed-only and cannot become artists (ADR-032): the role guard answers 403.
  @Roles('LISTENER', 'ARTIST')
  @Post('artist-profile')
  becomeArtist(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateArtistProfileDto,
  ): Promise<Me> {
    return this.users.becomeArtist(user, dto);
  }
}
