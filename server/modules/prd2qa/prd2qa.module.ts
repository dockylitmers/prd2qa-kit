import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import {
  AssetsModule,
  createPrd2qaMailTransport,
  JWT_ALGORITHM,
} from './host';
import { Prd2qaAttachmentsController } from './controllers/prd2qa-attachments.controller';
import { Prd2qaAuthController } from './controllers/prd2qa-auth.controller';
import { Prd2qaBootstrapController } from './controllers/prd2qa-bootstrap.controller';
import { Prd2qaNotificationsController } from './controllers/prd2qa-notifications.controller';
import { Prd2qaPeopleController } from './controllers/prd2qa-people.controller';
import { Prd2qaPostsController } from './controllers/prd2qa-posts.controller';
import { Prd2qaScreensController } from './controllers/prd2qa-screens.controller';
import { Prd2qaStoriesController } from './controllers/prd2qa-stories.controller';
import { Prd2qaTcChecksController } from './controllers/prd2qa-tc-checks.controller';
import { Prd2qaAuthGuard } from './guards/prd2qa-auth.guard';
import { LoginCodeCipher } from './services/login-code-cipher.service';
import { Prd2qaAttachmentsService } from './services/prd2qa-attachments.service';
import { Prd2qaAuthService } from './services/prd2qa-auth.service';
import { Prd2qaBootstrapService } from './services/prd2qa-bootstrap.service';
import {
  PRD2QA_MAIL_TRANSPORT,
  Prd2qaMailerService,
} from './services/prd2qa-mailer.service';
import { Prd2qaNotificationsService } from './services/prd2qa-notifications.service';
import { Prd2qaPeopleService } from './services/prd2qa-people.service';
import { Prd2qaPostsService } from './services/prd2qa-posts.service';
import { Prd2qaScreensService } from './services/prd2qa-screens.service';
import { Prd2qaStoriesService } from './services/prd2qa-stories.service';
import { Prd2qaTcChecksService } from './services/prd2qa-tc-checks.service';
import { Prd2qaTokenService } from './services/prd2qa-token.service';
import { Prd2qaUploadTokenService } from './services/prd2qa-upload-token.service';

/**
 * The QA board's API under /api/v1/prd2qa: its own people, bearer tokens
 * and upload passes, screen statuses, key user stories, test case checks,
 * posts, attachments and mention notifications (on the board only). It uses the app's JWT secret, mail account and file bucket,
 * and writes no app table; it reads an admin account only to make the
 * board's first admin.
 */
@Module({
  imports: [
    ConfigModule,
    AssetsModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'change-me'),
        signOptions: { algorithm: JWT_ALGORITHM },
      }),
    }),
  ],
  controllers: [
    Prd2qaAuthController,
    Prd2qaBootstrapController,
    Prd2qaPeopleController,
    Prd2qaScreensController,
    Prd2qaStoriesController,
    Prd2qaTcChecksController,
    Prd2qaPostsController,
    Prd2qaAttachmentsController,
    Prd2qaNotificationsController,
  ],
  providers: [
    Prd2qaAuthGuard,
    LoginCodeCipher,
    Prd2qaTokenService,
    Prd2qaUploadTokenService,
    Prd2qaMailerService,
    Prd2qaAuthService,
    Prd2qaBootstrapService,
    Prd2qaPeopleService,
    Prd2qaScreensService,
    Prd2qaStoriesService,
    Prd2qaTcChecksService,
    Prd2qaPostsService,
    Prd2qaAttachmentsService,
    Prd2qaNotificationsService,
    {
      provide: PRD2QA_MAIL_TRANSPORT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => createPrd2qaMailTransport(config),
    },
  ],
})
export class Prd2qaModule {}
