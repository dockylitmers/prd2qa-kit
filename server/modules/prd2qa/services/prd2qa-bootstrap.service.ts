import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Role } from '../host';
import { PrismaService } from '../host';
import { currentAdminRoleOf } from '../host';
import { recordActivity } from '../activity';
import { ensureBoardCounterRow, lockBoardRoster } from '../board-roster';
import {
  normalizeEmail,
  type SignedInResponse,
  toMe,
} from './prd2qa-auth.service';
import { Prd2qaTokenService } from './prd2qa-token.service';

export type BootstrapStatusResponse = { needsAdmin: boolean };

/** A board person's name is at most this long. */
const PERSON_NAME_MAX = 60;

const ACTIVE_ADMIN = { role: 'admin', deactivatedAt: null } as const;

/**
 * What making a first admin leaves in the activity log, here or by the seed
 * command. Once either is there, this way is closed for good.
 */
const FIRST_ADMIN_ACTIONS = [
  'person.admin_bootstrapped',
  'person.admin_seeded',
];

/** The super admin the first board admin is made from. */
type SuperAdminAccount = { userId: string; email: string; name: string };

function adminSignInRequired(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'PRD2QA_ADMIN_SIGN_IN_REQUIRED',
    message: 'Sign in to the admin console first.',
  });
}

function superAdminRequired(): ForbiddenException {
  return new ForbiddenException({
    code: 'PRD2QA_SUPER_ADMIN_REQUIRED',
    message: 'Only a super admin can make the first board admin.',
  });
}

function boardHasAdmin(): ConflictException {
  return new ConflictException({
    code: 'PRD2QA_BOARD_HAS_ADMIN',
    message: 'The board already has an admin. Ask them for an invite.',
  });
}

function firstAdminMade(): ConflictException {
  return new ConflictException({
    code: 'PRD2QA_FIRST_ADMIN_MADE',
    message:
      "The board's first admin was made already. More admins come by invite.",
  });
}

/**
 * The board's first admin without a server command: a super admin of the
 * service, signed in to the admin console, becomes an active board admin
 * under their account's email and name, and is signed in to the board at
 * once. It works once: only while the board has no active admin and never
 * had a first admin made. After that, people come in by invite, and a board
 * that loses every admin is put right with the seed command on the server.
 */
@Injectable()
export class Prd2qaBootstrapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: Prd2qaTokenService,
  ) {}

  async status(): Promise<BootstrapStatusResponse> {
    const admins = await this.prisma.prd2qaPerson.count({
      where: ACTIVE_ADMIN,
    });
    if (admins > 0) return { needsAdmin: false };
    return { needsAdmin: !(await this.firstAdminWasMade(this.prisma)) };
  }

  async bootstrap(
    userId: string,
    ipAddress?: string,
    now = new Date(),
  ): Promise<SignedInResponse> {
    const account = await this.readSuperAdmin(userId);
    await ensureBoardCounterRow(this.prisma);

    const person = await this.prisma.$transaction(async (tx) => {
      await lockBoardRoster(tx);
      const admins = await tx.prd2qaPerson.count({ where: ACTIVE_ADMIN });
      if (admins > 0) throw boardHasAdmin();
      if (await this.firstAdminWasMade(tx)) throw firstAdminMade();

      const existing = await tx.prd2qaPerson.findUnique({
        where: { email: account.email },
        select: { personId: true },
      });
      const data = {
        name: account.name,
        role: 'admin',
        deactivatedAt: null,
        lastLoginAt: now,
      };
      const made = existing
        ? await tx.prd2qaPerson.update({
            where: { personId: existing.personId },
            data,
          })
        : await tx.prd2qaPerson.create({
            data: { ...data, email: account.email },
          });

      await recordActivity(tx, {
        actorId: made.personId,
        action: 'person.admin_bootstrapped',
        target: `person:${made.personId}`,
        data: { created: !existing, appUserId: account.userId },
        ipAddress,
      });
      return made;
    });

    const { token, expiresAt } = await this.tokens.sign(person.personId, now);
    return { token, expiresAt, user: toMe(person) };
  }

  /** Whether a first admin was ever made, here or by the seed command. */
  private async firstAdminWasMade(
    client: Pick<PrismaService, 'prd2qaActivity'>,
  ): Promise<boolean> {
    const made = await client.prd2qaActivity.findFirst({
      where: { action: { in: FIRST_ADMIN_ACTIONS } },
      select: { activityId: true },
    });
    return made !== null;
  }

  /**
   * The admin console account behind the token, read fresh: no admin
   * console role (a customer, partner or influencer) is no admin sign-in,
   * and any admin role but super admin is not enough.
   */
  private async readSuperAdmin(userId: string): Promise<SuperAdminAccount> {
    const account = await this.prisma.userAccount.findUnique({
      where: { userId },
      select: {
        email: true,
        displayName: true,
        deactivatedAt: true,
        adminUserRoleByUserId: {
          where: { adminRole: { isActive: true } },
          select: { adminRole: { select: { roleKey: true } } },
        },
      },
    });
    const role =
      account && !account.deactivatedAt
        ? currentAdminRoleOf(
            account.adminUserRoleByUserId.map(
              (assignment) => assignment.adminRole.roleKey,
            ),
          )
        : null;
    if (!account || role === null) throw adminSignInRequired();
    if (role !== Role.SUPER_ADMIN) throw superAdminRequired();

    const email = normalizeEmail(account.email ?? '');
    if (!email) {
      throw new ForbiddenException({
        code: 'PRD2QA_ADMIN_EMAIL_MISSING',
        message: 'Your admin account has no email address for the board.',
      });
    }
    const name = account.displayName?.trim() || email.split('@')[0];
    // By character, so a cut never splits an emoji.
    const shortName = Array.from(name).slice(0, PERSON_NAME_MAX).join('');
    return { userId, email, name: shortName };
  }
}
