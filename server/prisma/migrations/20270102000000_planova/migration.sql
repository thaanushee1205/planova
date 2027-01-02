-- Additive only: no table or column is dropped, so existing rows are kept.
ALTER TABLE "User" ADD COLUMN "dateFormat" TEXT NOT NULL DEFAULT 'medium';
ALTER TABLE "User" ADD COLUMN "reminders" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Project" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Project" ADD COLUMN "color" TEXT NOT NULL DEFAULT 'sage';
ALTER TABLE "Project" ADD COLUMN "deadline" TEXT;

ALTER TABLE "Task" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Task" ADD COLUMN "notes" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Task" ADD COLUMN "startDate" TEXT;
ALTER TABLE "Task" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'TODO';
ALTER TABLE "Task" ADD COLUMN "tags" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Task" ADD COLUMN "reminder" INTEGER;
ALTER TABLE "Task" ADD COLUMN "repeat" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Task" ADD COLUMN "area" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Task" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Task" ADD COLUMN "archivedAt" DATETIME;
ALTER TABLE "Task" ADD COLUMN "completedAt" DATETIME;
UPDATE "Task" SET "status" = 'DONE', "completedAt" = "updatedAt" WHERE "done" = true;

ALTER TABLE "Goal" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';

CREATE TABLE "Note" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "folder" TEXT NOT NULL DEFAULT '',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Note_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Note_userId_idx" ON "Note"("userId");
