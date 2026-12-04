import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../host';
import {
  ListNotificationsQueryDto,
  ReadNotificationsDto,
} from '../dto/prd2qa.dto';
import {
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
} from '../guards/prd2qa-auth.guard';
import { PRD2QA_BOARD_THROTTLE } from '../prd2qa.constants';
import {
  type NotificationResponse,
  Prd2qaNotificationsService,
} from '../services/prd2qa-notifications.service';

/** The signed-in person's own board notifications; nothing is mailed. */
@ApiTags('QA board')
@ApiBearerAuth()
@Public()
@UseGuards(Prd2qaAuthGuard)
@Throttle(PRD2QA_BOARD_THROTTLE)
@Controller('prd2qa/notifications')
export class Prd2qaNotificationsController {
  constructor(private readonly notifications: Prd2qaNotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'My notifications, newest first',
    description:
      'Mentions of me in posts and comments. all is true when I was mentioned only as everyone. Page with before=<the last ID>.',
  })
  @ApiOkResponse({ description: 'NotificationResponse[]' })
  list(
    @CurrentPerson() person: BoardPerson,
    @Query() query: ListNotificationsQueryDto,
  ): Promise<NotificationResponse[]> {
    return this.notifications.list(person, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'How many of my notifications are unread' })
  @ApiOkResponse({ description: '{ count }' })
  unreadCount(
    @CurrentPerson() person: BoardPerson,
  ): Promise<{ count: number }> {
    return this.notifications.unreadCount(person);
  }

  @Post('read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark my notifications read',
    description:
      '{ ids } or { all: true }. IDs that are not mine change nothing. Answers how many stay unread.',
  })
  @ApiOkResponse({ description: '{ count } still unread' })
  markRead(
    @CurrentPerson() person: BoardPerson,
    @Body() dto: ReadNotificationsDto,
    @Req() request: Request,
  ): Promise<{ count: number }> {
    return this.notifications.markRead(person, dto, request.ip);
  }
}
