import {
  Body,
  Controller,
  Get,
  Param,
  Put,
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
  ListTcChecksQueryDto,
  SetTcCheckDto,
  TcIdParamDto,
} from '../dto/prd2qa.dto';
import {
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
} from '../guards/prd2qa-auth.guard';
import { PRD2QA_BOARD_THROTTLE } from '../prd2qa.constants';
import {
  Prd2qaTcChecksService,
  type TcCheckResponse,
} from '../services/prd2qa-tc-checks.service';

@ApiTags('QA board')
@ApiBearerAuth()
@Public()
@UseGuards(Prd2qaAuthGuard)
@Throttle(PRD2QA_BOARD_THROTTLE)
@Controller('prd2qa/tc-checks')
export class Prd2qaTcChecksController {
  constructor(private readonly tcChecksService: Prd2qaTcChecksService) {}

  @Get()
  @ApiOperation({ summary: "A screen's test case checks in this round" })
  @ApiOkResponse({
    description: '[{ tcId, role, result, by, at, postCode }]',
  })
  list(@Query() query: ListTcChecksQueryDto): Promise<TcCheckResponse[]> {
    return this.tcChecksService.list(query.screenId);
  }

  @Put(':tcId')
  @ApiOperation({
    summary: 'Pass, fail or clear a test case',
    description:
      'A developer checks as dev, a client as client, an admin as either. clear answers null.',
  })
  @ApiOkResponse({ description: 'The check, or null after clear' })
  set(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: TcIdParamDto,
    @Body() dto: SetTcCheckDto,
    @Req() request: Request,
  ): Promise<TcCheckResponse | null> {
    return this.tcChecksService.set(actor, params.tcId, dto, request.ip);
  }
}
