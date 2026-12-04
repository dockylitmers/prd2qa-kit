import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../host';
import { ScreenIdParamDto, SetScreenStatusDto } from '../dto/prd2qa.dto';
import {
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
  Prd2qaRoles,
} from '../guards/prd2qa-auth.guard';
import { PRD2QA_BOARD_THROTTLE } from '../prd2qa.constants';
import {
  Prd2qaScreensService,
  type ScreenStatusChangeResponse,
  type ScreenStatusResponse,
} from '../services/prd2qa-screens.service';

@ApiTags('QA board')
@ApiBearerAuth()
@Public()
@UseGuards(Prd2qaAuthGuard)
@Throttle(PRD2QA_BOARD_THROTTLE)
@Controller('prd2qa/screens')
export class Prd2qaScreensController {
  constructor(private readonly screensService: Prd2qaScreensService) {}

  @Get('status')
  @ApiOperation({
    summary: 'Statuses set on the board',
    description:
      'Screens without a row keep the initial status from their content file.',
  })
  @ApiOkResponse({ description: '[{ screenId, status, by, at }]' })
  listStatuses(): Promise<ScreenStatusResponse[]> {
    return this.screensService.listStatuses();
  }

  @Put(':id/status')
  @Prd2qaRoles('admin', 'dev')
  @ApiOperation({
    summary: "Set a screen's status",
    description:
      'Admins and developers only. done needs tcIds: every one passed by the client in this round, and no open bug on the screen.',
  })
  @ApiOkResponse({ description: '{ screenId, status, by, at }' })
  @ApiConflictResponse({ description: 'PRD2QA_SCREEN_NOT_DONE' })
  setStatus(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: ScreenIdParamDto,
    @Body() dto: SetScreenStatusDto,
    @Req() request: Request,
  ): Promise<ScreenStatusResponse> {
    return this.screensService.setStatus(actor, params.id, dto, request.ip);
  }

  @Get(':id/history')
  @ApiOperation({ summary: "A screen's status changes, newest first" })
  @ApiOkResponse({ description: '[{ from, to, by, at }]' })
  history(
    @Param() params: ScreenIdParamDto,
  ): Promise<ScreenStatusChangeResponse[]> {
    return this.screensService.history(params.id);
  }
}
