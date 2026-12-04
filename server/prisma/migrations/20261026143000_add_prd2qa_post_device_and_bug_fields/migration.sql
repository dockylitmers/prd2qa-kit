-- QA board posts name the phone they are about (ios, android or both), and a
-- bug keeps its steps to reproduce, expected and actual result in their own
-- columns. All four are optional; existing posts get null. prd2qa_post only.

-- AlterTable
ALTER TABLE `prd2qa_post` ADD COLUMN `actual` TEXT NULL,
    ADD COLUMN `device` VARCHAR(10) NULL,
    ADD COLUMN `expected` TEXT NULL,
    ADD COLUMN `steps` TEXT NULL;
