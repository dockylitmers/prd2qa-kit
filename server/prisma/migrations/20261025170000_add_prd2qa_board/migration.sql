-- The QA board (prd2qa): its own people, sign-in codes, screen statuses,
-- test case checks, posts with events, comments and attachments, one-time
-- upload tokens, an activity log and post code numbers. It creates prd2qa_*
-- tables only, and the post code counter's first row.

-- CreateTable
CREATE TABLE `prd2qa_person` (
    `person_id` BIGINT NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(255) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `role` VARCHAR(10) NOT NULL,
    `deactivated_at` DATETIME(3) NULL,
    `invited_by` BIGINT NULL,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `prd2qa_person_email_key`(`email`),
    PRIMARY KEY (`person_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_login_code` (
    `login_code_id` BIGINT NOT NULL AUTO_INCREMENT,
    `person_id` BIGINT NOT NULL,
    `code_cipher` VARCHAR(200) NULL,
    `failed_attempts` INTEGER NOT NULL DEFAULT 0,
    `mail_status` VARCHAR(10) NOT NULL DEFAULT 'sending',
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `prd2qa_login_code_person_id_created_at_idx`(`person_id`, `created_at`),
    PRIMARY KEY (`login_code_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_screen_status` (
    `screen_id` VARCHAR(80) NOT NULL,
    `status` VARCHAR(10) NOT NULL,
    `updated_by` BIGINT NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `prd2qa_screen_status_updated_by_idx`(`updated_by`),
    PRIMARY KEY (`screen_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_screen_status_change` (
    `change_id` BIGINT NOT NULL AUTO_INCREMENT,
    `screen_id` VARCHAR(80) NOT NULL,
    `from_status` VARCHAR(10) NULL,
    `to_status` VARCHAR(10) NOT NULL,
    `changed_by` BIGINT NOT NULL,
    `changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `prd2qa_screen_status_change_screen_id_changed_at_idx`(`screen_id`, `changed_at`),
    INDEX `prd2qa_screen_status_change_changed_by_idx`(`changed_by`),
    PRIMARY KEY (`change_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_tc_check` (
    `tc_check_id` BIGINT NOT NULL AUTO_INCREMENT,
    `round` INTEGER NOT NULL DEFAULT 1,
    `screen_id` VARCHAR(80) NOT NULL,
    `tc_id` VARCHAR(80) NOT NULL,
    `role` VARCHAR(10) NOT NULL,
    `result` VARCHAR(10) NOT NULL,
    `checked_by` BIGINT NOT NULL,
    `checked_at` DATETIME(3) NOT NULL,
    `post_id` BIGINT NULL,

    INDEX `prd2qa_tc_check_tc_id_result_idx`(`tc_id`, `result`),
    INDEX `prd2qa_tc_check_checked_by_idx`(`checked_by`),
    INDEX `prd2qa_tc_check_post_id_idx`(`post_id`),
    UNIQUE INDEX `prd2qa_tc_check_round_screen_id_tc_id_role_key`(`round`, `screen_id`, `tc_id`, `role`),
    PRIMARY KEY (`tc_check_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_post` (
    `post_id` BIGINT NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(20) NOT NULL,
    `type` VARCHAR(10) NOT NULL,
    `status` VARCHAR(10) NOT NULL,
    `resolution` VARCHAR(20) NULL,
    `title` VARCHAR(200) NOT NULL,
    `body` TEXT NOT NULL,
    `screen_id` VARCHAR(80) NULL,
    `links` JSON NOT NULL,
    `issues` JSON NOT NULL,
    `author_id` BIGINT NOT NULL,
    `assignee_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `prd2qa_post_code_key`(`code`),
    INDEX `prd2qa_post_screen_id_type_idx`(`screen_id`, `type`),
    INDEX `prd2qa_post_created_at_idx`(`created_at`),
    INDEX `prd2qa_post_author_id_idx`(`author_id`),
    INDEX `prd2qa_post_assignee_id_idx`(`assignee_id`),
    PRIMARY KEY (`post_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_post_event` (
    `event_id` BIGINT NOT NULL AUTO_INCREMENT,
    `post_id` BIGINT NOT NULL,
    `kind` VARCHAR(20) NOT NULL,
    `data` JSON NULL,
    `actor_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `prd2qa_post_event_post_id_created_at_idx`(`post_id`, `created_at`),
    INDEX `prd2qa_post_event_actor_id_idx`(`actor_id`),
    PRIMARY KEY (`event_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_comment` (
    `comment_id` BIGINT NOT NULL AUTO_INCREMENT,
    `post_id` BIGINT NOT NULL,
    `text` TEXT NOT NULL,
    `issue` JSON NULL,
    `author_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `prd2qa_comment_post_id_created_at_idx`(`post_id`, `created_at`),
    INDEX `prd2qa_comment_author_id_idx`(`author_id`),
    PRIMARY KEY (`comment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_attachment` (
    `attachment_id` BIGINT NOT NULL AUTO_INCREMENT,
    `storage_key` VARCHAR(255) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `content_type` VARCHAR(50) NOT NULL,
    `size` INTEGER NOT NULL,
    `original_name` VARCHAR(255) NULL,
    `uploader_id` BIGINT NOT NULL,
    `post_id` BIGINT NULL,
    `comment_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `prd2qa_attachment_storage_key_key`(`storage_key`),
    UNIQUE INDEX `prd2qa_attachment_url_key`(`url`),
    INDEX `prd2qa_attachment_uploader_id_idx`(`uploader_id`),
    INDEX `prd2qa_attachment_post_id_idx`(`post_id`),
    INDEX `prd2qa_attachment_comment_id_idx`(`comment_id`),
    PRIMARY KEY (`attachment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_upload_token` (
    `upload_token_id` BIGINT NOT NULL AUTO_INCREMENT,
    `person_id` BIGINT NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `prd2qa_upload_token_person_id_idx`(`person_id`),
    PRIMARY KEY (`upload_token_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_activity` (
    `activity_id` BIGINT NOT NULL AUTO_INCREMENT,
    `actor_id` BIGINT NULL,
    `action` VARCHAR(60) NOT NULL,
    `target` VARCHAR(120) NULL,
    `data` JSON NULL,
    `ip_address` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `prd2qa_activity_actor_id_idx`(`actor_id`),
    INDEX `prd2qa_activity_created_at_idx`(`created_at`),
    PRIMARY KEY (`activity_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prd2qa_code_sequence` (
    `project_key` VARCHAR(10) NOT NULL,
    `last_number` INTEGER NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`project_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `prd2qa_login_code` ADD CONSTRAINT `prd2qa_login_code_person_id_fkey` FOREIGN KEY (`person_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_screen_status` ADD CONSTRAINT `prd2qa_screen_status_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_screen_status_change` ADD CONSTRAINT `prd2qa_screen_status_change_changed_by_fkey` FOREIGN KEY (`changed_by`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_tc_check` ADD CONSTRAINT `prd2qa_tc_check_checked_by_fkey` FOREIGN KEY (`checked_by`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_tc_check` ADD CONSTRAINT `prd2qa_tc_check_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `prd2qa_post`(`post_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_post` ADD CONSTRAINT `prd2qa_post_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_post` ADD CONSTRAINT `prd2qa_post_assignee_id_fkey` FOREIGN KEY (`assignee_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_post_event` ADD CONSTRAINT `prd2qa_post_event_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `prd2qa_post`(`post_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_post_event` ADD CONSTRAINT `prd2qa_post_event_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_comment` ADD CONSTRAINT `prd2qa_comment_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `prd2qa_post`(`post_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_comment` ADD CONSTRAINT `prd2qa_comment_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_attachment` ADD CONSTRAINT `prd2qa_attachment_uploader_id_fkey` FOREIGN KEY (`uploader_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_attachment` ADD CONSTRAINT `prd2qa_attachment_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `prd2qa_post`(`post_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_attachment` ADD CONSTRAINT `prd2qa_attachment_comment_id_fkey` FOREIGN KEY (`comment_id`) REFERENCES `prd2qa_comment`(`comment_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_upload_token` ADD CONSTRAINT `prd2qa_upload_token_person_id_fkey` FOREIGN KEY (`person_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_activity` ADD CONSTRAINT `prd2qa_activity_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- The post code counter starts at PS-0, so the first posts only ever update it.
INSERT INTO `prd2qa_code_sequence` (`project_key`, `last_number`, `updated_at`) VALUES ('QA', 0, CURRENT_TIMESTAMP(3));
