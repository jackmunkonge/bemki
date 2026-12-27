import { sql } from 'drizzle-orm';
import {
  bigint,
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
// expects (see map/objects/user.md). Extra user fields are declared in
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
  /** An admin who turned their admin features off. Read it through currentUser, which then reports isAdmin as false. */
  adminPaused: boolean('admin_paused').notNull().default(false),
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
  /** The weekly class pattern classes are generated from. Null until someone sets it. */
  schedule: jsonb('schedule').$type<ClassSchedule>(),
  /** The class's name in the class menu while its teacher has no account. A teacher who joins takes over. */
  teacherName: text('teacher_name'),
  createdAt: createdAt(),
});

/** Weekly pattern: ISO weekdays (1 = Monday), wall-clock start and end in `timeZone`. */
export type ClassSchedule = { days: number[]; start: string; end: string; timeZone: string };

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

export const exportFormatEnum = pgEnum('export_format', ['csv', 'apkg', 'ankiconnect']);

export const exportJob = pgTable('export_job', {
  id: id(),
  format: exportFormatEnum('format').notNull().default('csv'),
  cardCount: integer('card_count').notNull(),
  /** The cards in this export, so the same file can be downloaded again. */
  cardIds: text('card_ids').array().notNull().default(sql`'{}'::text[]`),
  /** Cards per course, e.g. { 'pt-br': 29, bemba: 12 }. */
  byCourse: jsonb('by_course').$type<Partial<Record<CourseCode, number>>>().notNull().default({}),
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
    /** Free tags, exported to Anki next to the automatic ones (bemki, course, content type). */
    tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
    /** The note's id in the student's Anki, set by AnkiConnect, so a re-send updates it. */
    ankiNoteId: bigint('anki_note_id', { mode: 'number' }),
    lastExportJobId: text('last_export_job_id').references(() => exportJob.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('card_status_idx').on(t.status), index('card_lesson_idx').on(t.lessonId)],
);

/** The deck a course's new cards of one content type go to, instead of the default `Prefix::Type`. */
export const deckMapping = pgTable(
  'deck_mapping',
  {
    id: id(),
    courseId: text('course_id')
      .notNull()
      .references(() => course.id, { onDelete: 'cascade' }),
    contentType: contentTypeEnum('content_type').notNull(),
    deck: text('deck').notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('deck_mapping_unique').on(t.courseId, t.contentType)],
);

// ---------------------------------------------------------------------------
// Classes (calendar)
// ---------------------------------------------------------------------------

/**
 * One class. `uid` is its calendar event UID: set once and never changed, so
 * moving a class moves the event in every subscribed calendar. `slotDate` is
 * the date the weekly schedule gave it, which keeps generation idempotent even
 * after the class moves.
 */
export const classSession = pgTable(
  'class_session',
  {
    id: id(),
    uid: text('uid').notNull().unique(),
    courseId: text('course_id')
      .notNull()
      .references(() => course.id, { onDelete: 'cascade' }),
    slotDate: date('slot_date', { mode: 'string' }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    /** Bumped on every change, as the iCalendar SEQUENCE. */
    sequence: integer('sequence').notNull().default(0),
    movedFrom: timestamp('moved_from', { withTimezone: true }),
    movedBy: text('moved_by').references(() => user.id, { onDelete: 'set null' }),
    movedAt: timestamp('moved_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('class_session_slot_unique').on(t.courseId, t.slotDate), index('class_session_starts_idx').on(t.startsAt)],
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
  'homework_due',
  'class_moved',
  'feedback_new',
  'feedback_status',
  'feedback_reply',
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

// ---------------------------------------------------------------------------
// Feedback (bug reports and feature requests)
// ---------------------------------------------------------------------------

export const feedbackTypeEnum = pgEnum('feedback_type', ['bug', 'feature']);
export const feedbackStatusEnum = pgEnum('feedback_status', ['new', 'planned', 'done', 'wont_do']);

/**
 * - bug: did, expected, happened
 * - feature: description, rating (5 essential … 1 might be nice one day)
 */
export const feedback = pgTable(
  'feedback',
  {
    id: id(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    type: feedbackTypeEnum('type').notNull(),
    status: feedbackStatusEnum('status').notNull().default('new'),
    did: text('did').notNull().default(''),
    expected: text('expected').notNull().default(''),
    happened: text('happened').notNull().default(''),
    description: text('description').notNull().default(''),
    rating: integer('rating'),
    /** The page the sender was on when they opened the form. */
    page: text('page').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('feedback_status_idx').on(t.status)],
);

export const feedbackAttachmentKindEnum = pgEnum('feedback_attachment_kind', ['file', 'screenshot', 'recording']);

export const feedbackAttachment = pgTable('feedback_attachment', {
  id: id(),
  feedbackId: text('feedback_id')
    .notNull()
    .references(() => feedback.id, { onDelete: 'cascade' }),
  kind: feedbackAttachmentKindEnum('kind').notNull(),
  storageKey: text('storage_key').notNull().unique(),
  filename: text('filename').notNull(),
  contentType: text('content_type').notNull(),
  size: integer('size').notNull(),
  createdAt: createdAt(),
});

export const feedbackReply = pgTable('feedback_reply', {
  id: id(),
  feedbackId: text('feedback_id')
    .notNull()
    .references(() => feedback.id, { onDelete: 'cascade' }),
  userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  createdAt: createdAt(),
});

export type User = typeof user.$inferSelect;
export type Course = typeof course.$inferSelect;
export type Lesson = typeof lesson.$inferSelect;
export type ContentEntry = typeof contentEntry.$inferSelect;
export type SourceArtifact = typeof sourceArtifact.$inferSelect;
export type Card = typeof card.$inferSelect;
export type Homework = typeof homework.$inferSelect;
export type Notification = typeof notification.$inferSelect;
export type ClassSession = typeof classSession.$inferSelect;
export type Feedback = typeof feedback.$inferSelect;
export type FeedbackStatus = (typeof feedbackStatusEnum.enumValues)[number];
export type FeedbackType = (typeof feedbackTypeEnum.enumValues)[number];
export type ContentType = (typeof contentTypeEnum.enumValues)[number];
export type NoteType = (typeof noteTypeEnum.enumValues)[number];
export type CourseCode = (typeof courseCodeEnum.enumValues)[number];
export type Locale = (typeof localeEnum.enumValues)[number];
