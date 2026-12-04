import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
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
import { RequestLoginCodeDto, VerifyLoginCodeDto } from '../dto/prd2qa.dto';
import {
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
} from '../guards/prd2qa-auth.guard';
import {
  PRD2QA_BOARD_THROTTLE,
  PRD2QA_CODE_THROTTLE,
  PRD2QA_VERIFY_THROTTLE,
} from '../prd2qa.constants';
import {
  type CodeRequestedResponse,
  type MeResponse,
  Prd2qaAuthService,
  type SignedInResponse,
} from '../services/prd2qa-auth.service';

/** QA board sign-in with an emailed code; separate from app accounts. */
@ApiTags('QA board')
@Public()
@Controller('prd2qa')
export class Prd2qaAuthController {
  constructor(private readonly authService: Prd2qaAuthService) {}

  @Throttle(PRD2QA_CODE_THROTTLE)
  @Post('auth/code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mail a sign-in code to an invited address',
    description:
      'Answers at once and the same whether or not the address is invited; the code is mailed after. A code works once, for 10 minutes; one a minute and five an hour per person.',
  })
  @ApiOkResponse({ description: '{ expiresInSeconds, resendAfterSeconds }' })
  requestCode(
    @Body() dto: RequestLoginCodeDto,
    @Req() request: Request,
  ): CodeRequestedResponse {
    return this.authService.requestCode(dto.email, request.ip);
  }

  @Throttle(PRD2QA_VERIFY_THROTTLE)
  @Post('auth/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Trade the code for a 14-day bearer token',
    description:
      'Body { email, verificationCode }. Any failure answers 401 PRD2QA_CODE_INVALID after the same minimum time; the fifth wrong code retires it. After ten misses on codes from the last hour, or twenty from the last day, no code is checked for that person until those codes age (the answer stays the same).',
  })
  @ApiOkResponse({ description: '{ token, expiresAt, user }' })
  verify(
    @Body() dto: VerifyLoginCodeDto,
    @Req() request: Request,
  ): Promise<SignedInResponse> {
    return this.authService.verify(dto.email, dto.verificationCode, request.ip);
  }

  @Throttle(PRD2QA_BOARD_THROTTLE)
  @UseGuards(Prd2qaAuthGuard)
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'The signed-in board person' })
  @ApiOkResponse({ description: '{ id, email, name, role }' })
  me(@CurrentPerson() person: BoardPerson): MeResponse {
    return this.authService.me(person);
  }
}
