import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../host';
import {
  InvitePersonDto,
  PersonIdParamDto,
  UpdatePersonDto,
} from '../dto/prd2qa.dto';
import {
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
  Prd2qaRoles,
} from '../guards/prd2qa-auth.guard';
import { PRD2QA_BOARD_THROTTLE, PRD2QA_ROLES } from '../prd2qa.constants';
import {
  type InvitedPersonResponse,
  type LoginCodeResponse,
  type MentionablePersonResponse,
  type PersonResponse,
  Prd2qaPeopleService,
} from '../services/prd2qa-people.service';

@ApiTags('QA board')
@ApiBearerAuth()
@Public()
@UseGuards(Prd2qaAuthGuard)
@Prd2qaRoles('admin')
@Throttle(PRD2QA_BOARD_THROTTLE)
@Controller('prd2qa/people')
export class Prd2qaPeopleController {
  constructor(private readonly peopleService: Prd2qaPeopleService) {}

  @Get()
  @ApiOperation({ summary: 'Everyone on the board, with any pending code' })
  @ApiOkResponse({ description: 'PersonResponse[]' })
  list(): Promise<PersonResponse[]> {
    return this.peopleService.list();
  }

  @Get('mentionable')
  @Prd2qaRoles(...PRD2QA_ROLES)
  @ApiOperation({
    summary: 'People anyone signed in may mention',
    description:
      'Active people only, as { id, name, handle, role }; handle is the part of the email before @. No email address.',
  })
  @ApiOkResponse({ description: 'MentionablePersonResponse[]' })
  mentionable(): Promise<MentionablePersonResponse[]> {
    return this.peopleService.mentionable();
  }

  @Post()
  @ApiOperation({ summary: 'Invite a person by email; mails an invitation' })
  @ApiCreatedResponse({ description: 'The person with inviteMail' })
  invite(
    @CurrentPerson() actor: BoardPerson,
    @Body() dto: InvitePersonDto,
    @Req() request: Request,
  ): Promise<InvitedPersonResponse> {
    return this.peopleService.invite(actor, dto, request.ip);
  }

  @Patch(':id')
  @ApiOperation({ summary: "Change a person's name, role or active state" })
  @ApiOkResponse({ description: 'PersonResponse' })
  update(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: PersonIdParamDto,
    @Body() dto: UpdatePersonDto,
    @Req() request: Request,
  ): Promise<PersonResponse> {
    return this.peopleService.update(actor, BigInt(params.id), dto, request.ip);
  }

  @Get(':id/login-code')
  @ApiOperation({
    summary: "Read out a person's pending sign-in code",
    description:
      "For when the mail does not arrive (or sending is off). Every read is recorded. null when there is no usable code. 403 for another admin's code.",
  })
  @ApiOkResponse({ description: '{ code, expiresAt, mailStatus } or null' })
  readLoginCode(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: PersonIdParamDto,
    @Req() request: Request,
  ): Promise<LoginCodeResponse | null> {
    return this.peopleService.readLoginCode(
      actor,
      BigInt(params.id),
      request.ip,
    );
  }
}
