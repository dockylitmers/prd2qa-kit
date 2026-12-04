import { randomInt } from 'node:crypto';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import type { Prd2qaPerson, Prisma } from '@prisma/client';
import { isSameSecret } from '../host';
import { PrismaService } from '../host';
import { recordActivity } from '../activity';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import { renderLoginCodeMail } from '../mail/prd2qa-mail';
import {
  LOGIN_CODE_HOURLY_LIMIT,
  LOGIN_CODE_MAX_FAILURES,
  LOGIN_CODE_RESEND_MS,
  LOGIN_CODE_TTL_MS,
  LOGIN_DAILY_MISS_LIMIT,
  LOGIN_HOURLY_MISS_LIMIT,
} from '../prd2qa.constants';
import { LoginCodeCipher } from './login-code-cipher.service';
import { Prd2qaMailerService } from './prd2qa-mailer.service';
import { Prd2qaTokenService } from './prd2qa-token.service';

const ONE_HOUR_MS = 60 * 60_000;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;

export type MeResponse = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export type CodeRequestedResponse = {
  expiresInSeconds: number;
  resendAfterSeconds: number;
};

export type SignedInResponse = {
  token: string;
  expiresAt: Date;
  user: MeResponse;
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function toMe(
  person: Pick<Prd2qaPerson, 'personId' | 'email' | 'name' | 'role'>,
): MeResponse {
  return {
    id: person.personId.toString(),
    email: person.email,
    name: person.name,
    role: person.role,
  };
}

/** One answer for every failed sign-in, so it never tells who is invited. */
function invalidCode(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'PRD2QA_CODE_INVALID',
    message: 'The code is wrong or no longer valid. Ask for a new code.',
  });
}

/**
 * A failed sign-in takes at least this long, whatever failed, so its time
 * does not tell an invited address from one that is not.
 */
export const VERIFY_FAILURE_FLOOR_MS = 500;

async function holdUntil(time: number): Promise<void> {
  const wait = time - Date.now();
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

/**
 * Locks the person's row so their code requests and sign-ins go one at a
 * time. It must be the transaction's first statement, and a raw FOR UPDATE:
 * Prisma's update reads the row first without a lock, and under REPEATABLE
 * READ that read would fix what the transaction sees before the lock is held.
 */
async function lockPerson(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  personId: bigint,
): Promise<void> {
  await tx.$queryRaw`
    SELECT person_id
    FROM prd2qa_person
    WHERE person_id = ${personId}
    FOR UPDATE
  `;
}

/**
 * Whether the person has missed too often lately to have a code checked:
 * ten misses on codes issued in the last hour, or twenty on codes issued in
 * the last day. New codes do not reset it, and it lifts by itself as those
 * codes age.
 */
async function isSignInPaused(
  tx: Pick<Prisma.TransactionClient, 'prd2qaLoginCode'>,
  personId: bigint,
  now: Date,
): Promise<boolean> {
  const recent = await tx.prd2qaLoginCode.findMany({
    where: {
      personId,
      createdAt: { gt: new Date(now.getTime() - ONE_DAY_MS) },
    },
    select: { createdAt: true, failedAttempts: true },
  });
  const hourAgo = now.getTime() - ONE_HOUR_MS;
  let missesToday = 0;
  let missesThisHour = 0;
  for (const code of recent) {
    missesToday += code.failedAttempts;
    if (code.createdAt.getTime() > hourAgo) {
      missesThisHour += code.failedAttempts;
    }
  }
  return (
    missesThisHour >= LOGIN_HOURLY_MISS_LIMIT ||
    missesToday >= LOGIN_DAILY_MISS_LIMIT
  );
}

/**
 * Board sign-in: an invited, active person asks for a code by email and
 * trades it for a bearer token. Asking answers at once and does the rest
 * after, and every failed sign-in looks and takes the same, so neither tells
 * whether an address is invited.
 */
@Injectable()
export class Prd2qaAuthService {
  private readonly logger = new Logger(Prd2qaAuthService.name);
  /** The failed sign-in floor; tests lower it. */
  failureFloorMs = VERIFY_FAILURE_FLOOR_MS;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: LoginCodeCipher,
    private readonly tokens: Prd2qaTokenService,
    private readonly mailer: Prd2qaMailerService,
  ) {}

  requestCode(
    emailInput: string,
    ipAddress?: string,
    now = new Date(),
  ): CodeRequestedResponse {
    void this.issueAndMail(normalizeEmail(emailInput), ipAddress, now);
    return {
      expiresInSeconds: LOGIN_CODE_TTL_MS / 1000,
      resendAfterSeconds: LOGIN_CODE_RESEND_MS / 1000,
    };
  }

  private async issueAndMail(
    email: string,
    ipAddress: string | undefined,
    now: Date,
  ): Promise<void> {
    try {
      const person = await this.prisma.prd2qaPerson.findUnique({
        where: { email },
      });
      if (!person || person.deactivatedAt) return;

      const issued = await this.issueCode(person.personId, ipAddress, now);
      if (issued) {
        await this.mailCode(person.email, issued, now);
      }
    } catch (error) {
      this.logger.error({
        message: 'Board sign-in code could not be issued',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * A new code, which replaces the person's earlier ones; none within a
   * minute of the last or past five an hour (the earlier code still works).
   */
  private async issueCode(
    personId: bigint,
    ipAddress: string | undefined,
    now: Date,
  ): Promise<{ loginCodeId: bigint; code: string; expiresAt: Date } | null> {
    return this.prisma.$transaction(async (tx) => {
      // Two quick requests cannot both pass the limits.
      await lockPerson(tx, personId);
      const recent = await tx.prd2qaLoginCode.findMany({
        where: {
          personId,
          createdAt: { gt: new Date(now.getTime() - ONE_HOUR_MS) },
        },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      const last = recent[0]?.createdAt;
      if (
        recent.length >= LOGIN_CODE_HOURLY_LIMIT ||
        (last && now.getTime() - last.getTime() < LOGIN_CODE_RESEND_MS)
      ) {
        return null;
      }

      await tx.prd2qaLoginCode.updateMany({
        where: { personId, codeCipher: { not: null } },
        data: { codeCipher: null },
      });
      const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
      const expiresAt = new Date(now.getTime() + LOGIN_CODE_TTL_MS);
      const created = await tx.prd2qaLoginCode.create({
        data: {
          personId,
          codeCipher: this.cipher.encrypt(code, personId),
          expiresAt,
          createdAt: now,
        },
        select: { loginCodeId: true },
      });
      await recordActivity(tx, {
        actorId: personId,
        action: 'auth.code_requested',
        target: `person:${personId}`,
        data: { loginCodeId: created.loginCodeId.toString() },
        ipAddress,
      });

      return { loginCodeId: created.loginCodeId, code, expiresAt };
    });
  }

  private async mailCode(
    to: string,
    issued: { loginCodeId: bigint; code: string; expiresAt: Date },
    now: Date,
  ): Promise<void> {
    try {
      const outcome = await this.mailer.send(
        to,
        renderLoginCodeMail({
          code: issued.code,
          expiresInMinutes: Math.ceil(
            (issued.expiresAt.getTime() - now.getTime()) / 60_000,
          ),
        }),
      );
      await this.prisma.prd2qaLoginCode.update({
        where: { loginCodeId: issued.loginCodeId },
        data: { mailStatus: outcome },
      });
    } catch (error) {
      this.logger.error({
        message: 'Board sign-in code mail could not be recorded',
        loginCodeId: issued.loginCodeId.toString(),
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Trades the person's latest code for a token: unexpired, unused and
   * missed fewer than five times. A miss counts, and the fifth retires it;
   * after too many misses lately no code is checked for a while.
   */
  async verify(
    emailInput: string,
    codeInput: string,
    ipAddress?: string,
    now = new Date(),
  ): Promise<SignedInResponse> {
    const startedAt = Date.now();
    try {
      return await this.signIn(emailInput, codeInput, ipAddress, now);
    } catch (error) {
      await holdUntil(startedAt + this.failureFloorMs);
      throw error;
    }
  }

  private async signIn(
    emailInput: string,
    codeInput: string,
    ipAddress: string | undefined,
    now: Date,
  ): Promise<SignedInResponse> {
    const person = await this.prisma.prd2qaPerson.findUnique({
      where: { email: normalizeEmail(emailInput) },
    });
    if (!person || person.deactivatedAt) throw invalidCode();
    const { personId } = person;

    const signedIn = await this.prisma.$transaction(async (tx) => {
      // Guesses are checked one at a time; none slips past the limits.
      await lockPerson(tx, personId);
      if (await isSignInPaused(tx, personId, now)) return false;

      const latest = await tx.prd2qaLoginCode.findFirst({
        where: { personId },
        orderBy: { loginCodeId: 'desc' },
      });
      if (
        !latest?.codeCipher ||
        latest.usedAt ||
        latest.expiresAt <= now ||
        latest.failedAttempts >= LOGIN_CODE_MAX_FAILURES
      ) {
        return false;
      }

      const expected = this.cipher.decrypt(latest.codeCipher, personId);
      if (!expected || !isSameSecret(codeInput.trim(), expected)) {
        const missed = await tx.prd2qaLoginCode.update({
          where: { loginCodeId: latest.loginCodeId },
          data: { failedAttempts: { increment: 1 } },
          select: { failedAttempts: true },
        });
        const retired = missed.failedAttempts >= LOGIN_CODE_MAX_FAILURES;
        if (retired) {
          await tx.prd2qaLoginCode.update({
            where: { loginCodeId: latest.loginCodeId },
            data: { codeCipher: null },
          });
        }
        await recordActivity(tx, {
          actorId: personId,
          action: retired ? 'auth.code_locked' : 'auth.code_failed',
          target: `person:${personId}`,
          data: { failedAttempts: missed.failedAttempts },
          ipAddress,
        });
        return false;
      }

      // Spent only if still unspent, whatever was read above.
      const spent = await tx.prd2qaLoginCode.updateMany({
        where: {
          loginCodeId: latest.loginCodeId,
          usedAt: null,
          codeCipher: { not: null },
          failedAttempts: { lt: LOGIN_CODE_MAX_FAILURES },
        },
        data: { usedAt: now, codeCipher: null },
      });
      if (spent.count !== 1) return false;

      await tx.prd2qaPerson.update({
        where: { personId },
        data: { lastLoginAt: now },
      });
      await recordActivity(tx, {
        actorId: personId,
        action: 'auth.signed_in',
        target: `person:${personId}`,
        ipAddress,
      });
      return true;
    });
    if (!signedIn) throw invalidCode();

    const { token, expiresAt } = await this.tokens.sign(personId, now);
    return { token, expiresAt, user: toMe(person) };
  }

  me(person: BoardPerson): MeResponse {
    return toMe(person);
  }
}
