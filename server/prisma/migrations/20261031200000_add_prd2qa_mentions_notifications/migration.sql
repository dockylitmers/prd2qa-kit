-- QA board mentions and notifications: posts and comments keep who they
-- mention (person IDs or "all"), a post records when its text was edited,
-- and each mentioned person gets a board notification. Opinion status
-- `implementing` needs a wider status column. The new columns start as null.
-- The opinion resolution change_request is gone: opinions closed with it,
-- and their status events, become implemented. prd2qa tables only.

-- AlterTable
ALTER TABLE `prd2qa_comment` ADD COLUMN `mentions` JSON NULL;

-- AlterTable
ALTER TABLE `prd2qa_post` ADD COLUMN `edited_at` DATETIME(3) NULL,
    ADD COLUMN `mentions` JSON NULL,
    MODIFY `status` VARCHAR(20) NOT NULL;

-- CreateTable
CREATE TABLE `prd2qa_notification` (
    `notification_id` BIGINT NOT NULL AUTO_INCREMENT,
    `person_id` BIGINT NOT NULL,
    `kind` VARCHAR(20) NOT NULL,
    `post_id` BIGINT NOT NULL,
    `comment_id` BIGINT NULL,
    `actor_id` BIGINT NOT NULL,
    `to_all` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `read_at` DATETIME(3) NULL,

    INDEX `prd2qa_notification_person_id_read_at_created_at_idx`(`person_id`, `read_at`, `created_at`),
    INDEX `prd2qa_notification_person_id_notification_id_idx`(`person_id`, `notification_id`),
    INDEX `prd2qa_notification_post_id_comment_id_idx`(`post_id`, `comment_id`),
    INDEX `prd2qa_notification_comment_id_idx`(`comment_id`),
    INDEX `prd2qa_notification_actor_id_idx`(`actor_id`),
    PRIMARY KEY (`notification_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `prd2qa_notification` ADD CONSTRAINT `prd2qa_notification_person_id_fkey` FOREIGN KEY (`person_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_notification` ADD CONSTRAINT `prd2qa_notification_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `prd2qa_person`(`person_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_notification` ADD CONSTRAINT `prd2qa_notification_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `prd2qa_post`(`post_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prd2qa_notification` ADD CONSTRAINT `prd2qa_notification_comment_id_fkey` FOREIGN KEY (`comment_id`) REFERENCES `prd2qa_comment`(`comment_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Move opinions closed as change_request to implemented.
UPDATE `prd2qa_post`
SET `resolution` = 'implemented'
WHERE `type` = 'opinion' AND `resolution` = 'change_request';

-- And the status events that recorded it.
UPDATE `prd2qa_post_event`
SET `data` = JSON_SET(`data`, '$.resolution', 'implemented')
WHERE `kind` = 'status'
  AND JSON_UNQUOTE(JSON_EXTRACT(`data`, '$.resolution')) = 'change_request';
