import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../host';
import { JWT_ALGORITHM } from '../host';
import {
  ATTACHMENT_UPLOAD_PATH,
  PRD2QA_UPLOAD_TOKEN_AUDIENCE,
  PRD2QA_UPLOAD_TOKEN_TTL_SECONDS,
  ROW_ID,
} from '../prd2qa.constants';

export type IssuedUploadToken = {
  token: string;
  uploadUrl: string;
  expiresAt: Date;
};

/**
 * Passes for one upload each, sent from the browser straight to this API
 * with `Authorization: Upload <token>`, so a large video skips the board's
 * web server and its body limit. A pass is a JWT for the `prd2qa-upload`
 * audience naming a row here; the row makes it good for one use.
 */
@Injectable()
export class Prd2qaUploadTokenService {
  /**
   * Null in production without PRD2QA_API_URL or APP_URL: no pass then, not
   * a dead address.
   */
  private readonly uploadUrl: string | null;

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    // The board's own public API address first: APP_URL also feeds Swagger
    // and the CSRF list, so it stays as developers need it, even when that
    // is a plain-http address an https board page cannot send a file to.
    const apiUrl =
      config.get<string>('PRD2QA_API_URL')?.trim() ||
      config.get<string>('APP_URL')?.trim() ||
      (config.get<string>('NODE_ENV') === 'production'
        ? null
        : 'http://localhost:3000');
    this.uploadUrl = apiUrl
      ? `${apiUrl.replace(/\/+$/, '')}${ATTACHMENT_UPLOAD_PATH}`
      : null;
  }

  async issue(personId: bigint, now = new Date()): Promise<IssuedUploadToken> {
    if (!this.uploadUrl) {
      throw new ServiceUnavailableException(
        "The API's public address is not configured on this server",
      );
    }
    const expiresAt = new Date(
      now.getTime() + PRD2QA_UPLOAD_TOKEN_TTL_SECONDS * 1000,
    );
    const row = await this.prisma.prd2qaUploadToken.create({
      data: { personId, expiresAt, createdAt: now },
      select: { uploadTokenId: true },
    });
    const token = await this.jwtService.signAsync(
      {},
      {
        algorithm: JWT_ALGORITHM,
        audience: PRD2QA_UPLOAD_TOKEN_AUDIENCE,
        subject: personId.toString(),
        jwtid: row.uploadTokenId.toString(),
        expiresIn: PRD2QA_UPLOAD_TOKEN_TTL_SECONDS,
      },
    );
    return { token, uploadUrl: this.uploadUrl, expiresAt };
  }

  /**
   * Spends the pass and gives the person it was issued to, or null when it
   * is not valid, has expired or was used. One conditional update spends it,
   * so two uploads sent with the same pass cannot both get in.
   */
  async redeem(token: string, now = new Date()): Promise<bigint | null> {
    let payload: { sub?: unknown; jti?: unknown };
    try {
      payload = await this.jwtService.verifyAsync(token, {
        algorithms: [JWT_ALGORITHM],
        audience: PRD2QA_UPLOAD_TOKEN_AUDIENCE,
      });
    } catch {
      return null;
    }
    const { sub, jti } = payload;
    if (
      typeof sub !== 'string' ||
      !ROW_ID.test(sub) ||
      typeof jti !== 'string' ||
      !ROW_ID.test(jti)
    ) {
      return null;
    }

    const personId = BigInt(sub);
    const spent = await this.prisma.prd2qaUploadToken.updateMany({
      where: {
        uploadTokenId: BigInt(jti),
        personId,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });
    return spent.count === 1 ? personId : null;
  }
}
