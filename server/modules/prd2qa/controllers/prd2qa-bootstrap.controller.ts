import {
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { CurrentUser } from '../host';
import { Public } from '../host';
import type { JwtUser } from '../host';
import {
  PRD2QA_BOARD_THROTTLE,
  PRD2QA_BOOTSTRAP_THROTTLE,
} from '../prd2qa.constants';
import type { SignedInResponse } from '../services/prd2qa-auth.service';
import {
  type BootstrapStatusResponse,
  Prd2qaBootstrapService,
} from '../services/prd2qa-bootstrap.service';

type RequestWithCookies = Request & { cookies?: Record<string, unknown> };

/**
 * The board's first admin, made by a super admin of the service. Unlike the
 * other board routes, making one takes an admin console token, which the
 * app's own JWT guard checks.
 */
@ApiTags('QA board')
@Controller('prd2qa/bootstrap')
export class Prd2qaBootstrapController {
  constructor(
    private readonly bootstrapService: Prd2qaBootstrapService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(PRD2QA_BOARD_THROTTLE)
  @Get('status')
  @ApiOperation({
    summary: 'Whether the board still needs its first admin',
    description: 'needsAdmin is true while the board has no active admin.',
  })
  @ApiOkResponse({ description: '{ needsAdmin }' })
  status(): Promise<BootstrapStatusResponse> {
    return this.bootstrapService.status();
  }

  @Throttle(PRD2QA_BOOTSTRAP_THROTTLE)
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Make the signed-in super admin the first board admin',
    description:
      "Takes the admin console's own token as a bearer header only: a request that carries the app's session cookie is refused with 403 PRD2QA_BEARER_ONLY. The super admin's account email and name become an active board admin, signed in at once; the body is empty. It works once: 409 PRD2QA_FIRST_ADMIN_MADE after a first admin was made (here or by the seed command), even if the board later has none. 401 without an admin console sign-in: the app guard's own 401 for no token or one that is not an app session (a board token, say), PRD2QA_ADMIN_SIGN_IN_REQUIRED for a customer or partner account. 403 PRD2QA_SUPER_ADMIN_REQUIRED for any other admin, 409 PRD2QA_BOARD_HAS_ADMIN once the board has an active admin. Of two at once, one gets in.",
  })
  @ApiOkResponse({ description: '{ token, expiresAt, user }' })
  bootstrap(
    @CurrentUser() user: JwtUser,
    @Req() request: RequestWithCookies,
  ): Promise<SignedInResponse> {
    // A page script on a host that relays /api/v1 here would carry the admin
    // session cookie and get the raw board token back; the board's own web
    // server sends the admin token as a bearer header and no cookie.
    if (this.carriesAppSessionCookie(request)) {
      throw new ForbiddenException({
        code: 'PRD2QA_BEARER_ONLY',
        message: 'Send the admin token as a bearer header, not a cookie.',
      });
    }
    return this.bootstrapService.bootstrap(user.userId ?? user.sub, request.ip);
  }

  /** Whether the request carries the app's access or refresh cookie. */
  private carriesAppSessionCookie(request: RequestWithCookies): boolean {
    const cookies = request.cookies ?? {};
    return [
      this.config.get<string>('JWT_COOKIE_NAME', 'access_token'),
      this.config.get<string>('JWT_REFRESH_COOKIE_NAME', 'refresh_token'),
    ].some((name) => typeof cookies[name] === 'string' && cookies[name] !== '');
  }
}
