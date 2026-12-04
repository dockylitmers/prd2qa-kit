import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JWT_ALGORITHM } from '../host';
import {
  PRD2QA_TOKEN_AUDIENCE,
  PRD2QA_TOKEN_TTL_SECONDS,
  ROW_ID,
} from '../prd2qa.constants';

export type IssuedBoardToken = { token: string; expiresAt: Date };

/**
 * The board's bearer token: signed with the app's JWT secret but for the
 * `prd2qa` audience and with no session, so the app's guard refuses it (it
 * needs a session id) and the board refuses app tokens (no audience).
 */
@Injectable()
export class Prd2qaTokenService {
  constructor(private readonly jwtService: JwtService) {}

  async sign(personId: bigint, now = new Date()): Promise<IssuedBoardToken> {
    const token = await this.jwtService.signAsync(
      {},
      {
        algorithm: JWT_ALGORITHM,
        audience: PRD2QA_TOKEN_AUDIENCE,
        subject: personId.toString(),
        expiresIn: PRD2QA_TOKEN_TTL_SECONDS,
      },
    );
    return {
      token,
      expiresAt: new Date(now.getTime() + PRD2QA_TOKEN_TTL_SECONDS * 1000),
    };
  }

  /** The person the token was issued to, or null when it is not valid. */
  async verify(token: string): Promise<bigint | null> {
    try {
      const payload = await this.jwtService.verifyAsync<{ sub?: unknown }>(
        token,
        { algorithms: [JWT_ALGORITHM], audience: PRD2QA_TOKEN_AUDIENCE },
      );
      return typeof payload.sub === 'string' && ROW_ID.test(payload.sub)
        ? BigInt(payload.sub)
        : null;
    } catch {
      return null;
    }
  }
}
