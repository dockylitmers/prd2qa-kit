import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../host';
import {
  CreateStoryDto,
  ListStoriesQueryDto,
  OrderStoriesDto,
  StoryIdParamDto,
  UpdateStoryDto,
} from '../dto/prd2qa.dto';
import {
  type BoardPerson,
  CurrentPerson,
  Prd2qaAuthGuard,
} from '../guards/prd2qa-auth.guard';
import { PRD2QA_BOARD_THROTTLE } from '../prd2qa.constants';
import {
  Prd2qaStoriesService,
  type StoryResponse,
} from '../services/prd2qa-stories.service';

/** Key user stories on the storyboard; anyone signed in may change them. */
@ApiTags('QA board')
@ApiBearerAuth()
@Public()
@UseGuards(Prd2qaAuthGuard)
@Throttle(PRD2QA_BOARD_THROTTLE)
@Controller('prd2qa/stories')
export class Prd2qaStoriesController {
  constructor(private readonly storiesService: Prd2qaStoriesService) {}

  @Get()
  @ApiOperation({
    summary: 'Story changes made on the board',
    description:
      'Every row, deleted ones too, by position. The board lays them over the stories in its content file.',
  })
  @ApiOkResponse({ description: 'StoryResponse[]' })
  list(@Query() query: ListStoriesQueryDto): Promise<StoryResponse[]> {
    return this.storiesService.list(query.area);
  }

  @Post()
  @ApiOperation({
    summary: 'Add a story, or change or delete a content story',
    description:
      'Without baseId a new story. With baseId the content story of that ID: changed, or with deleted: true taken off the board.',
  })
  @ApiCreatedResponse({ description: 'StoryResponse' })
  @ApiConflictResponse({ description: 'PRD2QA_STORY_BUSY' })
  create(
    @CurrentPerson() actor: BoardPerson,
    @Body() dto: CreateStoryDto,
    @Req() request: Request,
  ): Promise<StoryResponse> {
    return this.storiesService.create(actor, dto, request.ip);
  }

  @Put('order')
  @ApiOperation({
    summary: 'Move stories',
    description:
      "Sets each listed story's position. A content story is named by baseId and needs no row yet.",
  })
  @ApiOkResponse({ description: "The area's StoryResponse[]" })
  @ApiNotFoundResponse({ description: 'PRD2QA_STORY_NOT_FOUND' })
  reorder(
    @CurrentPerson() actor: BoardPerson,
    @Body() dto: OrderStoriesDto,
    @Req() request: Request,
  ): Promise<StoryResponse[]> {
    return this.storiesService.reorder(actor, dto, request.ip);
  }

  @Patch(':id')
  @ApiOperation({
    summary: "Change a story's titles, steps or position",
    description: 'titleEn changes only together with titleKo.',
  })
  @ApiOkResponse({ description: 'StoryResponse' })
  @ApiNotFoundResponse({ description: 'PRD2QA_STORY_NOT_FOUND' })
  update(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: StoryIdParamDto,
    @Body() dto: UpdateStoryDto,
    @Req() request: Request,
  ): Promise<StoryResponse> {
    return this.storiesService.update(
      actor,
      BigInt(params.id),
      dto,
      request.ip,
    );
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a story',
    description:
      "A board story's row goes; a content story's row is marked deleted.",
  })
  @ApiOkResponse({ description: 'null' })
  @ApiNotFoundResponse({ description: 'PRD2QA_STORY_NOT_FOUND' })
  remove(
    @CurrentPerson() actor: BoardPerson,
    @Param() params: StoryIdParamDto,
    @Req() request: Request,
  ): Promise<null> {
    return this.storiesService.remove(actor, BigInt(params.id), request.ip);
  }
}
