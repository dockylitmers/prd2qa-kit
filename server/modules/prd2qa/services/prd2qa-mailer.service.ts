import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type MailConfig, readMailConfig } from '../host';
import { maskAddress } from '../host';
import type { MailTransport } from '../host';
import type { BoardMail } from '../mail/prd2qa-mail';

/** The NHN mail transport the board sends through, the app's own account. */
export const PRD2QA_MAIL_TRANSPORT = Symbol('PRD2QA_MAIL_TRANSPORT');

/** sent, skipped while the app's mail sending is off, or failed. */
export type BoardMailOutcome = 'sent' | 'skipped' | 'failed';

/**
 * Sends board mail straight away (a person is waiting for it) with the app's
 * mail settings. While MAIL_SENDING_ENABLED is not true nothing is sent, and
 * an admin reads the code out from the people screen instead.
 */
@Injectable()
export class Prd2qaMailerService {
  private readonly logger = new Logger(Prd2qaMailerService.name);
  private readonly mailConfig: MailConfig;

  constructor(
    config: ConfigService,
    @Inject(PRD2QA_MAIL_TRANSPORT) private readonly transport: MailTransport,
  ) {
    this.mailConfig = readMailConfig(config);
  }

  /** The board's sign-in page on the web app. */
  get loginUrl(): string {
    return `${this.mailConfig.webAppUrl}/prd2qa/login`;
  }

  async send(to: string, mail: BoardMail): Promise<BoardMailOutcome> {
    const context = { to: maskAddress(to), subject: redactCode(mail.subject) };
    if (!this.mailConfig.sendingEnabled) {
      this.logger.log({
        message: 'Board mail skipped: sending is off',
        ...context,
      });
      return 'skipped';
    }

    try {
      const result = await this.transport.send({ to, ...mail });
      this.logger.log({
        message: 'Board mail sent',
        ...context,
        providerRequestId: result.providerRequestId,
      });
      return 'sent';
    } catch (error) {
      this.logger.warn({
        message: 'Board mail failed',
        ...context,
        error: error instanceof Error ? error.message : String(error),
      });
      return 'failed';
    }
  }
}

function redactCode(subject: string): string {
  return subject.replace(/\d{6}/g, '******');
}
