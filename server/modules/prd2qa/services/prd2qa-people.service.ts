import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Prd2qaPerson } from '@prisma/client';
import { PrismaService } from '../host';
import { recordActivity } from '../activity';
import { ensureBoardCounterRow, lockBoardRoster } from '../board-roster';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import { renderInviteMail } from '../mail/prd2qa-mail';
import { LOGIN_CODE_MAX_FAILURES, type Prd2qaRole } from '../prd2qa.constants';
import { normalizeEmail } from './prd2qa-auth.service';
import { LoginCodeCipher } from './login-code-cipher.service';
import {
  type BoardMailOutcome,
  Prd2qaMailerService,
} from './prd2qa-mailer.service';

export type PendingCodeSummary = { expiresAt: Date; mailStatus: string };

export type PersonResponse = {
  id: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  /** A code the person asked for and has not used, if any. */
  pendingCode: PendingCodeSummary | null;
};

export type InvitedPersonResponse = PersonResponse & {
  inviteMail: BoardMailOutcome;
};

/** Someone to mention: never their email, only the part before @. */
export type MentionablePersonResponse = {
  id: string;
  name: string;
  handle: string;
  role: string;
};

export type LoginCodeResponse = {
  code: string;
  expiresAt: Date;
  mailStatus: string;
};

function toPerson(
  person: Prd2qaPerson,
  pendingCode: PendingCodeSummary | null = null,
): PersonResponse {
  return {
    id: person.personId.toString(),
    email: person.email,
    name: person.name,
    role: person.role,
    active: person.deactivatedAt === null,
    lastLoginAt: person.lastLoginAt,
    createdAt: person.createdAt,
    pendingCode,
  };
}

/** A code still good to sign in with: only the latest code keeps a cipher. */
function pendingCodeWhere(now: Date): Prisma.Prd2qaLoginCodeWhereInput {
  return {
    codeCipher: { not: null },
    usedAt: null,
    expiresAt: { gt: now },
    failedAttempts: { lt: LOGIN_CODE_MAX_FAILURES },
  };
}

/**
 * The people who may use the board, managed by its admins: invite by email,
 * change role, switch off. An admin can also read out a person's pending
 * sign-in code when the mail does not reach them; every read is recorded.
 */
@Injectable()
export class Prd2qaPeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: LoginCodeCipher,
    private readonly mailer: Prd2qaMailerService,
  ) {}

  async list(now = new Date()): Promise<PersonResponse[]> {
    const [people, pending] = await Promise.all([
      this.prisma.prd2qaPerson.findMany({ orderBy: { personId: 'asc' } }),
      this.prisma.prd2qaLoginCode.findMany({
        where: pendingCodeWhere(now),
        select: { personId: true, expiresAt: true, mailStatus: true },
      }),
    ]);
    const pendingByPerson = new Map(
      pending.map((code) => [
        code.personId,
        { expiresAt: code.expiresAt, mailStatus: code.mailStatus },
      ]),
    );

    return people.map((person) =>
      toPerson(person, pendingByPerson.get(person.personId) ?? null),
    );
  }

  /** Everyone active, by name, as a mention list shows them. */
  async mentionable(): Promise<MentionablePersonResponse[]> {
    const people = await this.prisma.prd2qaPerson.findMany({
      where: { deactivatedAt: null },
      orderBy: [{ name: 'asc' }, { personId: 'asc' }],
      select: { personId: true, name: true, email: true, role: true },
    });
    return people.map((person) => ({
      id: person.personId.toString(),
      name: person.name,
      handle: person.email.split('@')[0],
      role: person.role,
    }));
  }

  async invite(
    actor: BoardPerson,
    input: { email: string; name: string; role: Prd2qaRole },
    ipAddress?: string,
  ): Promise<InvitedPersonResponse> {
    const email = normalizeEmail(input.email);
    const name = input.name.trim();

    let person: Prd2qaPerson;
    try {
      person = await this.prisma.$transaction(async (tx) => {
        const created = await tx.prd2qaPerson.create({
          data: { email, name, role: input.role, invitedById: actor.personId },
        });
        await recordActivity(tx, {
          actorId: actor.personId,
          action: 'person.invited',
          target: `person:${created.personId}`,
          data: { role: input.role },
          ipAddress,
        });
        return created;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'PRD2QA_PERSON_EXISTS',
          message: 'This email is already on the board',
        });
      }
      throw error;
    }

    const inviteMail = await this.mailer.send(
      email,
      renderInviteMail({
        name,
        role: input.role,
        inviterName: actor.name,
        loginUrl: this.mailer.loginUrl,
      }),
    );
    return { ...toPerson(person), inviteMail };
  }

  /**
   * Changes a person's name, role or whether they are active. An admin cannot
   * take away their own admin access, and the board keeps one active admin,
   * even when two admins take each other's away at once.
   */
  async update(
    actor: BoardPerson,
    personId: bigint,
    input: { name?: string; role?: Prd2qaRole; active?: boolean },
    ipAddress?: string,
    now = new Date(),
  ): Promise<PersonResponse> {
    await ensureBoardCounterRow(this.prisma);
    return this.prisma.$transaction(async (tx) => {
      await lockBoardRoster(tx);
      const person = await tx.prd2qaPerson.findUnique({ where: { personId } });
      if (!person) throw new NotFoundException('No such person');

      const role = input.role ?? person.role;
      const active =
        input.active === undefined
          ? person.deactivatedAt === null
          : input.active;
      const wasActiveAdmin =
        person.role === 'admin' && person.deactivatedAt === null;
      const losesAdmin = wasActiveAdmin && (role !== 'admin' || !active);

      if (losesAdmin && person.personId === actor.personId) {
        throw new BadRequestException(
          'You cannot take away your own admin access',
        );
      }
      if (losesAdmin) {
        const otherAdmins = await tx.prd2qaPerson.count({
          where: {
            role: 'admin',
            deactivatedAt: null,
            personId: { not: personId },
          },
        });
        if (otherAdmins === 0) {
          throw new ConflictException(
            'The board needs at least one active admin',
          );
        }
      }

      const changes: Record<string, unknown> = {};
      const data: Prisma.Prd2qaPersonUpdateInput = {};
      const name = input.name?.trim();
      if (name !== undefined && name !== person.name) {
        data.name = name;
        changes.name = true;
      }
      if (role !== person.role) {
        data.role = role;
        changes.role = { from: person.role, to: role };
      }
      if (active !== (person.deactivatedAt === null)) {
        data.deactivatedAt = active ? null : now;
        changes.active = active;
      }
      if (Object.keys(changes).length === 0) return toPerson(person);

      const updated = await tx.prd2qaPerson.update({
        where: { personId },
        data,
      });
      if (!active) {
        // A switched-off person's pending code stops working too.
        await tx.prd2qaLoginCode.updateMany({
          where: { personId, codeCipher: { not: null } },
          data: { codeCipher: null },
        });
      }
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'person.updated',
        target: `person:${personId}`,
        data: changes as Prisma.InputJsonValue,
        ipAddress,
      });
      return toPerson(updated);
    });
  }

  /**
   * The person's pending sign-in code, or null when there is none. Another
   * admin's code is not for reading: it would let one admin sign in as
   * another.
   */
  async readLoginCode(
    actor: BoardPerson,
    personId: bigint,
    ipAddress?: string,
    now = new Date(),
  ): Promise<LoginCodeResponse | null> {
    const person = await this.prisma.prd2qaPerson.findUnique({
      where: { personId },
      select: { personId: true, role: true },
    });
    if (!person) throw new NotFoundException('No such person');
    if (person.role === 'admin' && personId !== actor.personId) {
      throw new ForbiddenException("Another admin's code is not shown");
    }

    const pending = await this.prisma.prd2qaLoginCode.findFirst({
      where: { personId, ...pendingCodeWhere(now) },
      orderBy: { loginCodeId: 'desc' },
    });
    const code =
      pending?.codeCipher && this.cipher.decrypt(pending.codeCipher, personId);

    await recordActivity(this.prisma, {
      actorId: actor.personId,
      action: 'person.login_code_viewed',
      target: `person:${personId}`,
      data: {
        found: Boolean(code),
        loginCodeId: pending?.loginCodeId.toString() ?? null,
      },
      ipAddress,
    });

    return pending && code
      ? { code, expiresAt: pending.expiresAt, mailStatus: pending.mailStatus }
      : null;
  }
}
