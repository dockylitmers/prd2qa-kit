/**
 * Everything the QA board module takes from the host NestJS app, in one
 * place. The module never imports the host directly; it imports this file.
 *
 * Install: copy this folder to `src/modules/prd2qa/` and point each export
 * below at your app's own code. The paths below assume the layout the kit
 * was extracted from (`src/common`, `src/database`, `src/modules/<name>`).
 * If your app has no such piece, write a small one here: the comment on each
 * line says what the module expects.
 */
import type { ConfigService } from '@nestjs/config';

// --- Auth -------------------------------------------------------------------

/**
 * `@Public()`: marks a route as open to the app's global JWT guard. The board
 * has its own bearer token (Prd2qaAuthGuard), so its routes skip the app's.
 */
export * from '../../common/decorators/public.decorator';
/** `@CurrentUser()`: the app's signed-in user (bootstrap only). */
export * from '../../common/decorators/current-user.decorator';
/** `JwtUser`: the shape `@CurrentUser()` returns (needs `sub`/id and role). */
export * from '../auth/types/jwt-user.type';
/** `JWT_ALGORITHM`: the algorithm the app signs its JWTs with, e.g. 'HS256'. */
export * from '../auth/utils/jwt-config.util';
/** `Role`: the app's role enum; bootstrap needs a super-admin value. */
export * from '../../common/auth/role.enum';
/**
 * `currentAdminRoleOf(prisma, userId)`: the user's admin role, or null.
 * Only the first-admin bootstrap uses it.
 */
export * from '../rbac/utils/admin-roles.util';
/** `isSameSecret(a, b)`: constant-time string compare. */
export * from '../../common/utils/secret-compare';

// --- Database ---------------------------------------------------------------

/** `PrismaService`: the app's PrismaClient provider, with the prd2qa models. */
export * from '../../database/prisma/prisma.service';

// --- Files ------------------------------------------------------------------

/**
 * `AssetsModule`, `ASSET_STORAGE` / `AssetStorage` (put, signed URL, delete),
 * `detectImageType(buffer)` and `UploadedAssetFile` (multer file): where
 * attachments are stored (S3 or similar).
 */
export * from '../assets/assets.module';
export * from '../assets/services/assets.service';
export * from '../assets/storage/asset-storage';
/** `SizeLimitedFileInterceptor`: multer upload with a byte cap. */
export * from '../../common/interceptors/size-limited-file.interceptor';

// --- Mail -------------------------------------------------------------------

/** `readMailConfig(config)` and `MailConfig`: the app's mail settings. */
export * from '../mail/mail-config';
/** `maskAddress(email)`: hides most of an address in logs. */
export * from '../mail/services/mail-dispatcher.service';
/** `MailTransport`: `{ send({ to, subject, html }) }`. */
export * from '../mail/transport/mail-transport';
/** `BRAND` (colours, font) and `escapeHtml()` for the mail layout. */
export * from '../mail/templates/layout';

import { readMailConfig } from '../mail/mail-config';
import { NhnCloudEmailTransport } from '../mail/transport/nhn-cloud-email.transport';

/**
 * The transport the board sends sign-in codes and invites with. Replace the
 * body with your app's mail transport (SES, SMTP, a mail API...).
 */
export function createPrd2qaMailTransport(config: ConfigService) {
  const mail = readMailConfig(config);
  return new NhnCloudEmailTransport({
    appKey: mail.appKey,
    secretKey: mail.secretKey,
    senderAddress: mail.senderAddress,
    senderName: mail.senderName,
  });
}
