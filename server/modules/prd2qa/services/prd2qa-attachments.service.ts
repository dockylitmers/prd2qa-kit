import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../host';
import type { UploadedAssetFile } from '../host';
import {
  ASSET_STORAGE,
  type AssetStorage,
} from '../host';
import { recordActivity } from '../activity';
import { detectAttachmentType } from '../attachment-type';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import {
  ATTACHMENT_KEY_PREFIX,
  ATTACHMENT_TOO_LARGE_MESSAGE,
  MAX_ATTACHMENT_BYTES,
} from '../prd2qa.constants';

export type AttachmentResponse = {
  url: string;
  kind: 'image' | 'video';
  contentType: string;
  size: number;
  name: string | null;
};

export function toAttachment(row: {
  url: string;
  contentType: string;
  size: number;
  originalName: string | null;
}): AttachmentResponse {
  return {
    url: row.url,
    kind: row.contentType.startsWith('video/') ? 'video' : 'image',
    contentType: row.contentType,
    size: row.size,
    name: row.originalName,
  };
}

/**
 * Screenshots and screen recordings for posts and comments, stored in the
 * service's bucket under `admin/prd2qa/attachments/`, its public prefix, with
 * a random key. An upload belongs to nothing until a post or comment by the
 * same person names it.
 */
@Injectable()
export class Prd2qaAttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ASSET_STORAGE) private readonly storage: AssetStorage | null,
  ) {}

  async upload(
    actor: BoardPerson,
    file: UploadedAssetFile | undefined,
    ipAddress?: string,
    now = new Date(),
  ): Promise<AttachmentResponse> {
    if (!this.storage) {
      throw new ServiceUnavailableException(
        'File storage is not configured on this server',
      );
    }
    const buffer = file?.buffer;
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Choose a file to upload');
    }
    if (buffer.length > MAX_ATTACHMENT_BYTES) {
      throw new PayloadTooLargeException(ATTACHMENT_TOO_LARGE_MESSAGE);
    }
    const type = detectAttachmentType(buffer);
    if (!type) {
      throw new BadRequestException(
        'Upload an image (jpg, png, gif, webp) or a video (mp4, mov, webm)',
      );
    }

    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const storageKey = `${ATTACHMENT_KEY_PREFIX}${now.getUTCFullYear()}/${month}/${randomUUID()}.${type.extension}`;
    await this.storage.put(storageKey, buffer, type.contentType);
    const url = this.storage.publicUrl(storageKey);
    const originalName = file?.originalname?.trim().slice(0, 255) || null;

    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.prd2qaAttachment.create({
        data: {
          storageKey,
          url,
          contentType: type.contentType,
          size: buffer.length,
          originalName,
          uploaderId: actor.personId,
          createdAt: now,
        },
      });
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'attachment.uploaded',
        target: `attachment:${created.attachmentId}`,
        data: { contentType: type.contentType, size: buffer.length },
        ipAddress,
      });
      return created;
    });
    return toAttachment(row);
  }
}

/**
 * Gives the uploads a post or comment names to it: each must be the actor's
 * own and not yet attached. One conditional update does it, so two posts
 * sent at once cannot both take the same upload; otherwise nothing is taken
 * and the transaction stops.
 */
export async function claimAttachments(
  tx: Pick<Prisma.TransactionClient, 'prd2qaAttachment'>,
  actor: BoardPerson,
  urls: string[],
  owner: { postId: bigint } | { commentId: bigint },
): Promise<number> {
  const wanted = [...new Set(urls)];
  if (wanted.length === 0) return 0;

  const claimed = await tx.prd2qaAttachment.updateMany({
    where: {
      url: { in: wanted },
      uploaderId: actor.personId,
      postId: null,
      commentId: null,
    },
    data: owner,
  });
  if (claimed.count !== wanted.length) {
    throw new BadRequestException(
      'Attach only files you uploaded here and have not attached yet',
    );
  }
  return claimed.count;
}
