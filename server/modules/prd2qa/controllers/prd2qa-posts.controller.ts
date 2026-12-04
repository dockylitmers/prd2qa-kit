import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../host';
import {
  CommentParamDto,
  CreateCommentDto,
  CreatePostDto,
  ListPostsQueryDto,
  PostCodeParamDto,
  UpdatePostDto,
} from '../dto/prd2qa.dto';
import {
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
} from '../guards/prd2qa-auth.guard';
import { PRD2QA_BOARD_THROTTLE } from '../prd2qa.constants';
import {
  type CommentResponse,
  type PostDetailResponse,
  type PostResponse,
  Prd2qaPostsService,
} from '../services/prd2qa-posts.service';

@ApiTags('QA board')
@ApiBearerAuth()
@Public()
@UseGuards(Prd2qaAuthGuard)
@Throttle(PRD2QA_BOARD_THROTTLE)
@Controller('prd2qa/posts')
export class Prd2qaPostsController {
  constructor(private readonly postsService: Prd2qaPostsService) {}

  @Get()
  @ApiOperation({ summary: 'Posts, newest first' })
  @ApiOkResponse({ description: 'PostResponse[]' })
  list(@Query() query: ListPostsQueryDto): Promise<PostResponse[]> {
    return this.postsService.list(query);
  }

  @Post()
  @ApiOperation({
    summary: 'Write a bug, opinion or question; it gets the next PS code',
    description:
      'Each linked test case’s latest failed check without a post is tied to this one. Steps, expected and actual are for bugs only. Each person in mentions (all: everyone active) but the author gets a board notification.',
  })
  @ApiCreatedResponse({ description: 'The post with its timeline' })
  create(
    @CurrentPerson() actor: BoardPerson,
    @Body() dto: CreatePostDto,
    @Req() request: Request,
  ): Promise<PostDetailResponse> {
    return this.postsService.create(actor, dto, request.ip);
  }

  @Get(':code')
  @ApiOperation({ summary: 'A post with its events and comments in order' })
  @ApiOkResponse({ description: 'PostDetailResponse' })
  get(@Param() params: PostCodeParamDto): Promise<PostDetailResponse> {
    return this.postsService.get(params.code);
  }

  @Patch(':code')
  @ApiOperation({
    summary:
      "Change a post's status, type, device, assignee, issue links or text",
    description:
      'Anyone on the board moves the status to any status of the type and chooses the resolution. An admin changes the type and the assignee and takes an issue off; the author may add an issue. The author, an admin or a developer sets the device (null takes it off). Closing needs a resolution of the type (a bug passing retest is fixed by itself). The author or an admin edits title, body, mentions and, on a bug, steps, expected and actual: recorded as an edited event with editedAt, and only newly mentioned people are notified.',
  })
  @ApiOkResponse({ description: 'PostDetailResponse' })
  update(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: PostCodeParamDto,
    @Body() dto: UpdatePostDto,
    @Req() request: Request,
  ): Promise<PostDetailResponse> {
    return this.postsService.update(actor, params.code, dto, request.ip);
  }

  @Post(':code/comments')
  @ApiOperation({
    summary: 'Comment on a post',
    description:
      'Each person in mentions (all: everyone active) but the author gets a board notification.',
  })
  @ApiCreatedResponse({ description: 'The comment' })
  comment(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: PostCodeParamDto,
    @Body() dto: CreateCommentDto,
    @Req() request: Request,
  ): Promise<CommentResponse> {
    return this.postsService.comment(actor, params.code, dto, request.ip);
  }

  @Delete(':code/comments/:commentId')
  @ApiOperation({
    summary: 'Delete a comment for good',
    description:
      'Its author or an admin. Its mention notifications and attachment records go with it (the files stay). A line it put on a post it named (#PS-n) moves to what on this post still names that post, or goes. Returns the post.',
  })
  @ApiOkResponse({ description: 'PostDetailResponse' })
  deleteComment(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: CommentParamDto,
    @Req() request: Request,
  ): Promise<PostDetailResponse> {
    return this.postsService.deleteComment(
      actor,
      params.code,
      params.commentId,
      request.ip,
    );
  }
}
