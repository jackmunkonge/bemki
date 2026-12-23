import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Better Auth tables. Column names and types must match what Better Auth
// expects (see map note: auth boundary). Extra user fields are declared in
// src/lib/auth.ts as additionalFields.
// ---------------------------------------------------------------------------

export const roleEnum = pgEnum('role', ['student', 'teacher']);
export const localeEnum = pgEnum('locale', ['en', 'pt-BR']);

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  role: roleEnum('role').notNull().default('student'),
  isAdmin: boolean('is_admin').notNull().default(false),
  /** Null until the person picks a language; until then the browser decides. */
  locale: localeEnum('locale'),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  /** Phase 1: secret token in the private .ics feed URL. */
  calendarToken: text('calendar_token').unique(),
});

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------------------------------------------------------------------------
// Courses, membership, invites, password reset links
// ---------------------------------------------------------------------------

export const courseCodeEnum = pgEnum('course_code', ['pt-br', 'bemba']);

export const course = pgTable('course', {
  id: id(),
  code: courseCodeEnum('code').notNull().unique(),
  /** Anki deck prefix, e.g. PT-BR::Vocab. An identifier, never translated. */
  deckPrefix: text('deck_prefix').notNull(),
  calendarEnabled: boolean('calendar_enabled').notNull().default(false),
  createdAt: createdAt(),
});

export const courseMembership = pgTable(
  'course_membership',
  {
    id: id(),
    courseId: text('course_id')
      .notNull()
      .references(() => course.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: roleEnum('role').notNull(),
    joinedAt: createdAt(),
  },
  (t) => [uniqueIndex('course_membership_unique').on(t.courseId, t.userId)],
);

/** One open teacher invite per course at most. It closes when used or revoked. */
export const invite = pgTable(
  'invite',
  {
    id: id(),
    token: text('token').notNull().unique(),
    courseId: text('course_id')
      .notNull()
      .references(() => course.id, { onDelete: 'cascade' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    usedBy: text('used_by').references(() => user.id, { onDelete: 'set null' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [index('invite_course_idx').on(t.courseId)],
);

export const passwordResetLink = pgTable('password_reset_link', {
  id: id(),
  token: text('token').notNull().unique(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// Lessons and their content
// ---------------------------------------------------------------------------

export const lesson = pgTable(
  'lesson',
  {
    id: id(),
    courseId: text('course_id')
      .notNull()
      .references(() => course.id, { onDelete: 'cascade' }),
    /** The class date. Lessons are keyed and listed by it. */
    date: date('date', { mode: 'string' }).notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('lesson_course_date_unique').on(t.courseId, t.date)],
);

export const contentTypeEnum = pgEnum('content_type', [
  'vocab',
  'phrase',
  'idiom',
  'correction',
  'grammar',
  'cloze',
]);
export const entryStatusEnum = pgEnum('entry_status', ['draft', 'ready']);

/**
 * One piece of lesson content typed in by the teacher.
 * - vocab, phrase, idiom: text = the Portuguese, translation = the meaning
 * - correction: text = what was said (wrong), translation = the right version, explanation = why
 * - grammar: text = the point or rule, translation = explanation in English, example = example sentence
 * - cloze: text = sentence with {{c1::...}} deletions, explanation = hint or translation
 */
export const contentEntry = pgTable(
  'content_entry',
  {
    id: id(),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lesson.id, { onDelete: 'cascade' }),
    type: contentTypeEnum('type').notNull(),
    text: text('text').notNull(),
    translation: text('translation').notNull().default(''),
    explanation: text('explanation').notNull().default(''),
    example: text('example').notNull().default(''),
    status: entryStatusEnum('status').notNull().default('draft'),
    position: integer('position').notNull().default(0),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('content_entry_lesson_idx').on(t.lessonId)],
);

// ---------------------------------------------------------------------------
// Bemba screenshots and reading batches
// ---------------------------------------------------------------------------

export const readingStatusEnum = pgEnum('reading_status', ['waiting', 'in_batch', 'read']);

export const readingBatch = pgTable('reading_batch', {
  id: id(),
  /** Version of the batch result format the batch was downloaded with. */
  formatVersion: integer('format_version').notNull(),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  downloadedAt: createdAt(),
  importedAt: timestamp('imported_at', { withTimezone: true }),
});

export const sourceArtifact = pgTable(
  'source_artifact',
  {
    id: id(),
    courseId: text('course_id')
      .notNull()
      .references(() => course.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lesson.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull().unique(),
    filename: text('filename').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    status: readingStatusEnum('status').notNull().default('waiting'),
    batchId: text('batch_id').references(() => readingBatch.id, { onDelete: 'set null' }),
    /** The slide text the AI tool read, kept next to the original image. */
    extractedText: text('extracted_text'),
    uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => [index('source_artifact_status_idx').on(t.status), index('source_artifact_lesson_idx').on(t.lessonId)],
);

// ---------------------------------------------------------------------------
// Cards and export
// ---------------------------------------------------------------------------

export const noteTypeEnum = pgEnum('note_type', ['basic', 'basic-reversed', 'basic-typein', 'cloze']);
export const cardStatusEnum = pgEnum('card_status', ['suggested', 'approved', 'exported']);

export const exportJob = pgTable('export_job', {
  id: id(),
  format: text('format').notNull().default('csv'),
  cardCount: integer('card_count').notNull(),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

/**
 * A flashcard. `guid` is the stable Anki GUID: it is set once and never
 * changes, so re-exports update the existing Anki note.
 * Fields: for basic note types `front` and `back`; for cloze `front` holds the
 * cloze text and `back` the Back Extra. `notes` is appended to the back.
 */
export const card = pgTable(
  'card',
  {
    id: id(),
    guid: text('guid').notNull().unique(),
    courseId: text('course_id')
      .notNull()
      .references(() => course.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id').references(() => lesson.id, { onDelete: 'set null' }),
    noteType: noteTypeEnum('note_type').notNull(),
    front: text('front').notNull(),
    back: text('back').notNull().default(''),
    notes: text('notes').notNull().default(''),
    deck: text('deck').notNull(),
    contentType: contentTypeEnum('content_type').notNull(),
    status: cardStatusEnum('status').notNull().default('suggested'),
    contentEntryId: text('content_entry_id')
      .unique()
      .references(() => contentEntry.id, { onDelete: 'set null' }),
    sourceArtifactId: text('source_artifact_id').references(() => sourceArtifact.id, { onDelete: 'set null' }),
    batchId: text('batch_id').references(() => readingBatch.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    exportedAt: timestamp('exported_at', { withTimezone: true }),
    lastExportJobId: text('last_export_job_id').references(() => exportJob.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('card_status_idx').on(t.status), index('card_lesson_idx').on(t.lessonId)],
);

// ---------------------------------------------------------------------------
// Homework
// ---------------------------------------------------------------------------

export const homeworkStatusEnum = pgEnum('homework_status', ['not_started', 'in_progress', 'done']);

export const homework = pgTable('homework', {
  id: id(),
  courseId: text('course_id')
    .notNull()
    .references(() => course.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  instructions: text('instructions').notNull().default(''),
  dueDate: date('due_date', { mode: 'string' }).notNull(),
  status: homeworkStatusEnum('status').notNull().default('not_started'),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const submission = pgTable('submission', {
  id: id(),
  homeworkId: text('homework_id')
    .notNull()
    .references(() => homework.id, { onDelete: 'cascade' }),
  userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  note: text('note').notNull().default(''),
  submittedAt: createdAt(),
});

export const attachmentKindEnum = pgEnum('attachment_kind', ['brief', 'submission']);

export const homeworkAttachment = pgTable('homework_attachment', {
  id: id(),
  homeworkId: text('homework_id')
    .notNull()
    .references(() => homework.id, { onDelete: 'cascade' }),
  submissionId: text('submission_id').references(() => submission.id, { onDelete: 'cascade' }),
  kind: attachmentKindEnum('kind').notNull(),
  storageKey: text('storage_key').notNull().unique(),
  filename: text('filename').notNull(),
  contentType: text('content_type').notNull(),
  size: integer('size').notNull(),
  uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

// ---------------------------------------------------------------------------
// Notifications (in-app only; Bemki sends no email)
// ---------------------------------------------------------------------------

export const notificationKindEnum = pgEnum('notification_kind', [
  'lesson_content',
  'cards_imported',
  'homework_set',
  'homework_handed_in',
]);

/** Text is rendered at display time from `kind` + `data`, so it follows the reader's language. */
export const notification = pgTable(
  'notification',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: notificationKindEnum('kind').notNull(),
    data: jsonb('data').$type<Record<string, string | number>>().notNull().default({}),
    href: text('href').notNull(),
    /** Groups repeat events (e.g. more content on the same lesson) into one unread item. */
    groupKey: text('group_key'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('notification_user_idx').on(t.userId, t.readAt)],
);

export type User = typeof user.$inferSelect;
export type Course = typeof course.$inferSelect;
export type Lesson = typeof lesson.$inferSelect;
export type ContentEntry = typeof contentEntry.$inferSelect;
export type SourceArtifact = typeof sourceArtifact.$inferSelect;
export type Card = typeof card.$inferSelect;
export type Homework = typeof homework.$inferSelect;
export type Notification = typeof notification.$inferSelect;
export type ContentType = (typeof contentTypeEnum.enumValues)[number];
export type NoteType = (typeof noteTypeEnum.enumValues)[number];
export type CourseCode = (typeof courseCodeEnum.enumValues)[number];
export type Locale = (typeof localeEnum.enumValues)[number];
