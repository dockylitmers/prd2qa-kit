import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../host';
import { SizeLimitedFileInterceptor } from '../host';
import type { UploadedAssetFile } from '../host';
import {
  AcceptsUploadToken,
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
} from '../guards/prd2qa-auth.guard';
import {
  ATTACHMENT_TOO_LARGE_MESSAGE,
  MAX_ATTACHMENT_BYTES,
  PRD2QA_BOARD_THROTTLE,
} from '../prd2qa.constants';
import {
  type AttachmentResponse,
  Prd2qaAttachmentsService,
} from '../services/prd2qa-attachments.service';
import {
  type IssuedUploadToken,
  Prd2qaUploadTokenService,
} from '../services/prd2qa-upload-token.service';

@ApiTags('QA board')
@ApiBearerAuth()
@Public()
@UseGuards(Prd2qaAuthGuard)
@Throttle(PRD2QA_BOARD_THROTTLE)
@Controller('prd2qa/attachments')
export class Prd2qaAttachmentsController {
  constructor(
    private readonly attachmentsService: Prd2qaAttachmentsService,
    private readonly uploadTokens: Prd2qaUploadTokenService,
  ) {}

  @Post('upload-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get a pass to upload one file straight to this API',
    description:
      'Bearer only. The pass works once, for 10 minutes: send the file to uploadUrl with `Authorization: Upload <token>`. It is spent when the upload starts, so a refused or broken upload needs a new pass.',
  })
  @ApiOkResponse({ description: '{ token, uploadUrl, expiresAt }' })
  issueUploadToken(
    @CurrentPerson() actor: BoardPerson,
  ): Promise<IssuedUploadToken> {
    return this.uploadTokens.issue(actor.personId);
  }

  @Post()
  @AcceptsUploadToken()
  @UseInterceptors(
    // A larger file is cut off here with 413 before it is buffered whole; with
    // the small field limits the whole body stays near 50 MB.
    SizeLimitedFileInterceptor(
      'file',
      MAX_ATTACHMENT_BYTES,
      ATTACHMENT_TOO_LARGE_MESSAGE,
      {
        limits: { files: 1, fields: 10, fieldSize: 1024 },
        defParamCharset: 'utf8',
      },
    ),
  )
  @ApiOperation({
    summary: 'Upload an image or video (≤ 50 MB) for a post or comment',
    description:
      'With the bearer token, or from the browser with `Authorization: Upload <token>` from upload-token, which this spends; the upload is then recorded for the person the pass was issued to. jpg, png, gif, webp, mp4, mov or webm, read from the file itself. Send the returned url in the post or comment.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiCreatedResponse({
    description: '{ url, kind, contentType, size, name }',
  })
  upload(
    @CurrentPerson() actor: BoardPerson,
    @UploadedFile() file: UploadedAssetFile | undefined,
    @Req() request: Request,
  ): Promise<AttachmentResponse> {
    return this.attachmentsService.upload(actor, file, request.ip);
  }
}
