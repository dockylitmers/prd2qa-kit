import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateBy,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { MAX_ISSUE_URL_LENGTH } from '../issue-link';
import {
  CONTENT_ID,
  MAX_MENTIONS,
  MENTION,
  NOTIFICATION_PAGE_DEFAULT,
  NOTIFICATION_PAGE_MAX,
  NOTIFICATION_READ_MAX,
  POST_CODE,
  POST_DEVICES,
  POST_RESOLUTIONS,
  POST_STATUSES,
  POST_TYPES,
  type PostDevice,
  type PostResolution,
  type PostStatus,
  type PostType,
  PRD2QA_ROLES,
  type Prd2qaRole,
  REF_ID,
  ROW_ID,
  SCREEN_ID,
  SCREEN_STATUSES,
  STORY_AREAS,
  STORY_MAX_STEPS,
  STORY_ORDER_MAX,
  STORY_POSITION_MAX,
  STORY_TITLE_EN_MAX,
  STORY_TITLE_KO_MAX,
  type ScreenStatus,
  type StoryArea,
  TC_CHECK_RESULTS,
  TC_CHECK_ROLES,
  type TcCheckResult,
  type TcCheckRole,
} from '../prd2qa.constants';

const MAX_BODY_LENGTH = 20_000;
const MAX_LIST = 20;

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/** Trimmed, with an empty answer as none. */
function trimToNull(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function normalizeEmail(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

// --- sign-in -------------------------------------------------------------

export class RequestLoginCodeDto {
  @ApiProperty({ example: 'reviewer@example.com' })
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail()
  @MaxLength(255)
  email!: string;
}

export class VerifyLoginCodeDto extends RequestLoginCodeDto {
  /** Named so the request log masks it, as it does verification codes. */
  @ApiProperty({ example: '012345', description: 'The six-digit code mailed' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @Matches(/^\d{6}$/, { message: 'verificationCode must be six digits' })
  verificationCode!: string;
}

// --- people --------------------------------------------------------------

export class PersonIdParamDto {
  @ApiProperty({ example: '3' })
  @IsString()
  @Matches(ROW_ID)
  id!: string;
}

export class InvitePersonDto {
  @ApiProperty({ example: 'reviewer@example.com' })
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: '김검수' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name!: string;

  @ApiProperty({ enum: PRD2QA_ROLES, example: 'client' })
  @IsIn(PRD2QA_ROLES)
  role!: Prd2qaRole;
}

export class UpdatePersonDto {
  @ApiPropertyOptional({ example: '김검수' })
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name?: string;

  @ApiPropertyOptional({ enum: PRD2QA_ROLES })
  @IsOptional()
  @IsIn(PRD2QA_ROLES)
  role?: Prd2qaRole;

  @ApiPropertyOptional({ description: 'false switches the person off' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

// --- screens and test cases ---------------------------------------------

export class ScreenIdParamDto {
  @ApiProperty({ example: 'product-list' })
  @IsString()
  @MaxLength(80)
  @Matches(SCREEN_ID)
  id!: string;
}

export class SetScreenStatusDto {
  @ApiProperty({ enum: SCREEN_STATUSES, example: 'review' })
  @IsIn(SCREEN_STATUSES)
  status!: ScreenStatus;

  @ApiPropertyOptional({
    description:
      "The screen's test case IDs; required for done, which needs every one passed by the client",
    example: ['TC-3.1-E4', 'TC-HOME-01'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(300)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  @Matches(REF_ID, { each: true })
  tcIds?: string[];
}

export class ListTcChecksQueryDto {
  @ApiProperty({ example: 'home' })
  @IsString()
  @MaxLength(80)
  @Matches(SCREEN_ID)
  screenId!: string;
}

export class TcIdParamDto {
  @ApiProperty({ example: 'TC-3.1-E4' })
  @IsString()
  @MaxLength(80)
  @Matches(REF_ID)
  tcId!: string;
}

export class SetTcCheckDto {
  @ApiProperty({ example: 'home' })
  @IsString()
  @MaxLength(80)
  @Matches(SCREEN_ID)
  screenId!: string;

  @ApiProperty({ enum: TC_CHECK_ROLES, example: 'client' })
  @IsIn(TC_CHECK_ROLES)
  role!: TcCheckRole;

  @ApiProperty({ enum: TC_CHECK_RESULTS, example: 'pass' })
  @IsIn(TC_CHECK_RESULTS)
  result!: TcCheckResult;
}

// --- posts and comments --------------------------------------------------

/**
 * Who a text mentions: up to 50 person IDs as strings, or `all` for everyone
 * active. The service checks the people are on the board and active.
 */
function Mentions() {
  return applyDecorators(
    ApiPropertyOptional({
      description: `Person IDs or "all", at most ${MAX_MENTIONS}; each mentioned person gets a board notification`,
      example: ['2', 'all'],
      type: [String],
    }),
    ValidateIf((dto: { mentions?: unknown }) => dto.mentions !== undefined),
    IsArray(),
    ArrayMaxSize(MAX_MENTIONS),
    IsString({ each: true }),
    Matches(MENTION, {
      each: true,
      message: 'each mention must be a person ID or all',
    }),
  );
}

export class PostCodeParamDto {
  @ApiProperty({ example: 'PS-12' })
  @IsString()
  @MaxLength(20)
  @Matches(POST_CODE)
  code!: string;
}

export class CommentParamDto extends PostCodeParamDto {
  @ApiProperty({ example: '3' })
  @IsString()
  @Matches(ROW_ID)
  commentId!: string;
}

export class ListPostsQueryDto {
  @ApiPropertyOptional({ example: 'home' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(SCREEN_ID)
  screenId?: string;

  @ApiPropertyOptional({ enum: POST_TYPES })
  @IsOptional()
  @IsIn(POST_TYPES)
  type?: PostType;

  @ApiPropertyOptional({
    description: 'open (not closed), closed, or one status',
    enum: ['open', ...POST_STATUSES],
  })
  @IsOptional()
  @IsIn(['open', ...POST_STATUSES])
  state?: string;
}

export class CreatePostDto {
  @ApiProperty({ enum: POST_TYPES, example: 'bug' })
  @IsIn(POST_TYPES)
  type!: PostType;

  @ApiProperty({ example: '상품 카드를 눌러도 이동하지 않음' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({
    description: 'On a bug, more details below steps, expected and actual',
    example: '인기 탭에서도 같아요.',
  })
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  body!: string;

  @ApiPropertyOptional({
    enum: POST_DEVICES,
    description: 'The phone the post is about; none when left out',
  })
  @IsOptional()
  @IsIn(POST_DEVICES)
  device?: PostDevice;

  @ApiPropertyOptional({
    description: 'A bug’s steps to reproduce; bugs only, empty is none',
    example: '1. 홈에서 상품 카드를 누른다',
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  steps?: string | null;

  @ApiPropertyOptional({
    description: 'What the steps should do; bugs only, empty is none',
    example: '상품 상세가 열린다',
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  expected?: string | null;

  @ApiPropertyOptional({
    description: 'What the steps did instead; bugs only, empty is none',
    example: '아무 일도 일어나지 않는다',
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  actual?: string | null;

  @ApiPropertyOptional({ example: 'home' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(SCREEN_ID)
  screenId?: string;

  @ApiPropertyOptional({
    description: 'Test case and requirement IDs the post is about',
    example: ['TC-3.1-E4', 'FR-3.1-007'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_LIST)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  @Matches(REF_ID, { each: true })
  links?: string[];

  @ApiPropertyOptional({
    description: 'Issue addresses (GitHub, Jira, Linear or any web page)',
    example: ['https://github.com/acme/app/issues/1'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_LIST)
  @IsString({ each: true })
  @MaxLength(MAX_ISSUE_URL_LENGTH, { each: true })
  issues?: string[];

  @ApiPropertyOptional({
    description: 'URLs returned by POST /prd2qa/attachments',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_LIST)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  attachments?: string[];

  @Mentions()
  mentions?: string[];
}

export class UpdatePostDto {
  @ApiPropertyOptional({ enum: POST_STATUSES })
  @IsOptional()
  @IsIn(POST_STATUSES)
  status?: PostStatus;

  @ApiPropertyOptional({ enum: POST_TYPES })
  @IsOptional()
  @IsIn(POST_TYPES)
  type?: PostType;

  @ApiPropertyOptional({
    enum: POST_DEVICES,
    description:
      'The phone the post is about; null takes it off. The author, an admin or a developer',
    nullable: true,
  })
  @IsOptional()
  @IsIn(POST_DEVICES)
  device?: PostDevice | null;

  @ApiPropertyOptional({
    enum: POST_RESOLUTIONS,
    description:
      "Why the post is closed, from its type's list: opinion handled_by_data, implemented, declined, merged; bug fixed, cannot_reproduce, intended, merged; question answered, merged, not_needed",
  })
  @IsOptional()
  @IsIn(POST_RESOLUTIONS)
  resolution?: PostResolution;

  @ApiPropertyOptional({
    description: 'A person ID; null takes the assignee off',
    example: '2',
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(ROW_ID)
  assignee?: string | null;

  @ApiPropertyOptional({ example: 'https://github.com/acme/app/issues/1' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_ISSUE_URL_LENGTH)
  addIssue?: string;

  @ApiPropertyOptional({
    description: 'The address of a linked issue to take off',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_ISSUE_URL_LENGTH)
  removeIssue?: string;

  @ApiPropertyOptional({
    example: '상품 카드를 눌러도 이동하지 않음',
    description: 'A new title; the author or an admin',
  })
  @ValidateIf((dto: UpdatePostDto) => dto.title !== undefined)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    description: 'New text (on a bug, more details); the author or an admin',
  })
  @ValidateIf((dto: UpdatePostDto) => dto.body !== undefined)
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  body?: string;

  @ApiPropertyOptional({
    description: 'A bug’s steps to reproduce; bugs only, empty or null is none',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  steps?: string | null;

  @ApiPropertyOptional({
    description: 'What the steps should do; bugs only, empty or null is none',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  expected?: string | null;

  @ApiPropertyOptional({
    description: 'What the steps did instead; bugs only, empty or null is none',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(MAX_BODY_LENGTH)
  actual?: string | null;

  @Mentions()
  mentions?: string[];
}

export class CreateCommentDto {
  @ApiProperty({ example: '재검증했는데 아직 같아요.' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_BODY_LENGTH)
  text!: string;

  @ApiPropertyOptional({ example: 'https://github.com/acme/app/pull/2' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_ISSUE_URL_LENGTH)
  issue?: string;

  @ApiPropertyOptional({
    description: 'URLs returned by POST /prd2qa/attachments',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_LIST)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  attachments?: string[];

  @Mentions()
  mentions?: string[];
}

// --- notifications -------------------------------------------------------

export class ListNotificationsQueryDto {
  @ApiPropertyOptional({
    example: NOTIFICATION_PAGE_DEFAULT,
    description: `How many, newest first (1-${NOTIFICATION_PAGE_MAX})`,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(NOTIFICATION_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({
    example: '120',
    description: 'A notification ID: only older ones (the next page)',
  })
  @IsOptional()
  @IsString()
  @Matches(ROW_ID)
  before?: string;
}

export class ReadNotificationsDto {
  @ApiPropertyOptional({
    example: ['120', '118'],
    description: 'Notifications to mark read; others’ are left alone',
  })
  @ValidateIf((dto: ReadNotificationsDto) => dto.ids !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(NOTIFICATION_READ_MAX)
  @IsString({ each: true })
  @Matches(ROW_ID, { each: true })
  ids?: string[];

  @ApiPropertyOptional({ description: 'true marks every one read' })
  @IsOptional()
  @IsBoolean()
  all?: boolean;
}

// --- key user stories ----------------------------------------------------

export class StoryIdParamDto {
  @ApiProperty({ example: '4' })
  @IsString()
  @Matches(ROW_ID)
  id!: string;
}

export class ListStoriesQueryDto {
  @ApiPropertyOptional({
    enum: STORY_AREAS,
    description: 'One area; every area when left out',
  })
  @IsOptional()
  @IsIn(STORY_AREAS)
  area?: StoryArea;
}

/** Screen IDs in order; the same screen may come back later. */
function StorySteps() {
  return applyDecorators(
    IsArray(),
    ArrayMinSize(1),
    ArrayMaxSize(STORY_MAX_STEPS),
    IsString({ each: true }),
    MaxLength(80, { each: true }),
    Matches(CONTENT_ID, { each: true }),
  );
}

/**
 * At most `max` UTF-16 units. MaxLength counts a character with a variation
 * selector (U+FE0F) as one, but the column stores it as two; a string's
 * length is never below what the column counts.
 */
function MaxCodeUnits(max: number) {
  return ValidateBy({
    name: 'maxCodeUnits',
    constraints: [max],
    validator: {
      validate: (value: unknown) =>
        typeof value !== 'string' || value.length <= max,
      defaultMessage: () => `$property must be at most ${max} characters`,
    },
  });
}

export class CreateStoryDto {
  @ApiProperty({ example: 'customer' })
  @IsIn(STORY_AREAS)
  area!: StoryArea;

  @ApiPropertyOptional({
    example: 'buy-install',
    description:
      'The content file story this changes or deletes; left out for a new story. A second call for the same story changes the same row.',
  })
  @ValidateIf((dto: CreateStoryDto) => dto.baseId !== undefined)
  @IsString()
  @MaxLength(80)
  @Matches(CONTENT_ID)
  baseId?: string;

  @ApiPropertyOptional({
    description:
      'true takes the content story off the board (needs baseId); the other fields are then not needed',
  })
  @IsOptional()
  @IsBoolean()
  deleted?: boolean;

  @ApiProperty({ example: '상품 골라 결제하기', maxLength: STORY_TITLE_KO_MAX })
  @ValidateIf((dto: CreateStoryDto) => dto.deleted !== true)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(STORY_TITLE_KO_MAX)
  @MaxCodeUnits(STORY_TITLE_KO_MAX)
  titleKo?: string;

  @ApiPropertyOptional({
    example: 'Pick products and pay',
    description: 'Empty or left out shows the Korean title',
    maxLength: STORY_TITLE_EN_MAX,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(STORY_TITLE_EN_MAX)
  @MaxCodeUnits(STORY_TITLE_EN_MAX)
  titleEn?: string | null;

  @ApiProperty({
    example: ['home', 'product-list', 'cart'],
    description: `1-${STORY_MAX_STEPS} screen IDs of the area, in order`,
  })
  @ValidateIf((dto: CreateStoryDto) => dto.deleted !== true)
  @StorySteps()
  steps?: string[];

  @ApiPropertyOptional({
    example: 40,
    description:
      "Smaller comes first; a content story's default is (index + 1) × 10. A new story without one comes last",
  })
  @ValidateIf((dto: CreateStoryDto) => dto.position !== undefined)
  @IsInt()
  @Min(0)
  @Max(STORY_POSITION_MAX)
  position?: number;
}

export class UpdateStoryDto {
  @ApiPropertyOptional({
    example: '상품 골라 결제하기',
    description: 'Needed with titleEn: the two titles change together',
    maxLength: STORY_TITLE_KO_MAX,
  })
  @ValidateIf(
    (dto: UpdateStoryDto) =>
      dto.titleKo !== undefined || dto.titleEn !== undefined,
  )
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(STORY_TITLE_KO_MAX)
  @MaxCodeUnits(STORY_TITLE_KO_MAX)
  titleKo?: string;

  @ApiPropertyOptional({
    example: 'Pick products and pay',
    description: 'Empty or null shows the Korean title',
    maxLength: STORY_TITLE_EN_MAX,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) => trimToNull(value))
  @IsString()
  @MaxLength(STORY_TITLE_EN_MAX)
  @MaxCodeUnits(STORY_TITLE_EN_MAX)
  titleEn?: string | null;

  @ApiPropertyOptional({ example: ['home', 'product-list'] })
  @ValidateIf((dto: UpdateStoryDto) => dto.steps !== undefined)
  @StorySteps()
  steps?: string[];

  @ApiPropertyOptional({ example: 20 })
  @ValidateIf((dto: UpdateStoryDto) => dto.position !== undefined)
  @IsInt()
  @Min(0)
  @Max(STORY_POSITION_MAX)
  position?: number;
}

export class StoryOrderItemDto {
  @ApiPropertyOptional({ example: '4', description: 'A board row ID' })
  @ValidateIf((dto: StoryOrderItemDto) => dto.id !== undefined)
  @IsString()
  @Matches(ROW_ID)
  id?: string;

  @ApiPropertyOptional({
    example: 'buy-install',
    description: 'Or a content story ID, which needs no row yet',
  })
  @ValidateIf((dto: StoryOrderItemDto) => dto.baseId !== undefined)
  @IsString()
  @MaxLength(80)
  @Matches(CONTENT_ID)
  baseId?: string;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(0)
  @Max(STORY_POSITION_MAX)
  position!: number;
}

export class OrderStoriesDto {
  @ApiProperty({ example: 'customer' })
  @IsIn(STORY_AREAS)
  area!: StoryArea;

  @ApiProperty({
    type: [StoryOrderItemDto],
    description: 'Each story with its new position: id or baseId, not both',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(STORY_ORDER_MAX)
  @ValidateNested({ each: true })
  @Type(() => StoryOrderItemDto)
  items!: StoryOrderItemDto[];
}
