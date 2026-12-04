import { detectImageType } from './host';

export type AttachmentType = {
  kind: 'image' | 'video';
  extension: string;
  contentType: string;
};

/**
 * Reads what an upload is from its first bytes, not its name or the
 * browser's Content-Type: jpg, png, gif and webp images (as admin images
 * are read) and mp4, mov and webm videos.
 */
export function detectAttachmentType(buffer: Buffer): AttachmentType | null {
  const image = detectImageType(buffer);
  if (image) {
    return { kind: 'image', ...image };
  }

  // ISO base media files (mp4, mov) open with a box `<size>ftyp<brand>`.
  if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buffer.toString('ascii', 8, 12);
    return brand === 'qt  '
      ? { kind: 'video', extension: 'mov', contentType: 'video/quicktime' }
      : { kind: 'video', extension: 'mp4', contentType: 'video/mp4' };
  }

  // WebM is Matroska: an EBML header.
  if (
    buffer.length >= 4 &&
    buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
  ) {
    return { kind: 'video', extension: 'webm', contentType: 'video/webm' };
  }

  return null;
}
