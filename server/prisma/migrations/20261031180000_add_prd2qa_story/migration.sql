-- QA board key user stories as the board changes them. The content file's
-- stories stay the default: a row with base_id changes, moves or (deleted)
-- hides one of them, and a row without one is a story added on the board.
-- prd2qa_story only.

-- CreateTable
CREATE TABLE `prd2qa_story` (
    `story_id` BIGINT NOT NULL AUTO_INCREMENT,
    `area` VARCHAR(40) NOT NULL,
    `base_id` VARCHAR(80) NULL,
    `title_ko` VARCHAR(60) NULL,
    `title_en` VARCHAR(80) NULL,
    `steps` JSON NULL,
    `position` INTEGER NULL,
    `deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_by` BIGINT NOT NULL,
    `updated_by` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `prd2qa_story_created_by_idx`(`created_by`),
    INDEX `prd2qa_story_updated_by_idx`(`updated_by`),
    UNIQUE INDEX `prd2qa_story_area_base_id_key`(`area`, `base_id`),
    PRIMARY KEY (`story_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `prd2qa_story` ADD CONSTRAINT `prd2qa_story_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_story` ADD CONSTRAINT `prd2qa_story_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;
