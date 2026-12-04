import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../host';
import { PRD2QA_ROLES, type Prd2qaRole } from '../prd2qa.constants';
import { Prd2qaTokenService } from '../services/prd2qa-token.service';
import { Prd2qaUploadTokenService } from '../services/prd2qa-upload-token.service';

/** The signed-in board person, read fresh from the table on each request. */
export type BoardPerson = {
  personId: bigint;
  email: string;
  name: string;
  role: Prd2qaRole;
};

type BoardRequest = Request & { prd2qaPerson?: BoardPerson };

export const PRD2QA_ROLES_KEY = 'prd2qa:roles';

/** Limits a board route to these roles; without it any signed-in person. */
export const Prd2qaRoles = (...roles: Prd2qaRole[]) =>
  SetMetadata(PRD2QA_ROLES_KEY, roles);

export const PRD2QA_UPLOAD_TOKEN_KEY = 'prd2qa:upload-token';

/**
 * Also lets in a one-time upload pass (`Authorization: Upload <token>`),
 * which works on no route without this.
 */
export const AcceptsUploadToken = () =>
  SetMetadata(PRD2QA_UPLOAD_TOKEN_KEY, true);

export const CurrentPerson = createParamDecorator(
  (_data: unknown, context: ExecutionContext): BoardPerson => {
    const request = context.switchToHttp().getRequest<BoardRequest>();
    if (!request.prd2qaPerson) {
      throw new UnauthorizedException('Board sign-in is required');
    }
    return request.prd2qaPerson;
  },
);

type Credentials = { scheme: 'bearer' | 'upload'; token: string };

function readCredentials(
  header: string | string[] | undefined,
): Credentials | null {
  const value = Array.isArray(header) ? header[0] : header;
  const [scheme, token, ...rest] = value?.trim().split(/\s+/) ?? [];
  const name = scheme?.toLowerCase();
  return (name === 'bearer' || name === 'upload') && token && rest.length === 0
    ? { scheme: name, token }
    : null;
}

export function isPrd2qaRole(value: string): value is Prd2qaRole {
  return (PRD2QA_ROLES as readonly string[]).includes(value);
}

/**
 * Lets in board people only, by their bearer token, or on an upload route
 * by an upload pass, which is spent here before the file is read. The role
 * and whether the person is still active come from the table, so a change
 * applies at once. Board routes are also @Public() so the app's own JWT
 * guard stays out.
 */
@Injectable()
export class Prd2qaAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: Prd2qaTokenService,
    private readonly uploadTokens: Prd2qaUploadTokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<BoardRequest>();
    const credentials = readCredentials(request.headers.authorization);
    const personId = credentials
      ? await this.verify(credentials, context)
      : null;
    if (personId === null) {
      throw new UnauthorizedException('Board sign-in is required');
    }

    const person = await this.prisma.prd2qaPerson.findUnique({
      where: { personId },
      select: {
        personId: true,
        email: true,
        name: true,
        role: true,
        deactivatedAt: true,
      },
    });
    if (!person || person.deactivatedAt || !isPrd2qaRole(person.role)) {
      throw new UnauthorizedException('Board sign-in is required');
    }

    const roles =
      this.reflector.getAllAndOverride<Prd2qaRole[]>(PRD2QA_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    if (roles.length > 0 && !roles.includes(person.role)) {
      throw new ForbiddenException('Your board role cannot do this');
    }

    request.prd2qaPerson = {
      personId: person.personId,
      email: person.email,
      name: person.name,
      role: person.role,
    };
    return true;
  }

  private verify(
    credentials: Credentials,
    context: ExecutionContext,
  ): Promise<bigint | null> {
    if (credentials.scheme === 'bearer') {
      return this.tokens.verify(credentials.token);
    }
    const acceptsUpload = this.reflector.getAllAndOverride<boolean>(
      PRD2QA_UPLOAD_TOKEN_KEY,
      [context.getHandler(), context.getClass()],
    );
    return acceptsUpload === true
      ? this.uploadTokens.redeem(credentials.token)
      : Promise.resolve(null);
  }
}
