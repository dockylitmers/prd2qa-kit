import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const FORMAT_VERSION = 'v1';
const KEY_INFO = 'prd2qa:login-code:v1';

/**
 * Keeps a sign-in code encrypted for its person, `v1.<iv>.<tag>.<ciphertext>`,
 * so an admin can read it out when the mail does not arrive. The key is
 * derived from the app's JWT secret; a code copied onto another person does
 * not open.
 */
@Injectable()
export class LoginCodeCipher {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const secret = config.get<string>('JWT_SECRET', 'change-me');
    this.key = Buffer.from(hkdfSync('sha256', secret, '', KEY_INFO, 32));
  }

  encrypt(code: string, personId: bigint): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    cipher.setAAD(Buffer.from(`person:${personId}`, 'utf8'));
    const ciphertext = Buffer.concat([
      cipher.update(code, 'utf8'),
      cipher.final(),
    ]);

    return [
      FORMAT_VERSION,
      iv.toString('base64url'),
      cipher.getAuthTag().toString('base64url'),
      ciphertext.toString('base64url'),
    ].join('.');
  }

  /** The code, or null when the value is malformed, tampered or not theirs. */
  decrypt(value: string, personId: bigint): string | null {
    const [version, iv, tag, ciphertext, ...rest] = value.split('.');
    if (
      version !== FORMAT_VERSION ||
      !iv ||
      !tag ||
      !ciphertext ||
      rest.length > 0
    ) {
      return null;
    }

    try {
      const decipher = createDecipheriv(
        ALGORITHM,
        this.key,
        Buffer.from(iv, 'base64url'),
        { authTagLength: AUTH_TAG_BYTES },
      );
      decipher.setAAD(Buffer.from(`person:${personId}`, 'utf8'));
      decipher.setAuthTag(Buffer.from(tag, 'base64url'));
      return Buffer.concat([
        decipher.update(Buffer.from(ciphertext, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      return null;
    }
  }
}
