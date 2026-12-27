// Seeds the dev database with the data the Figma mockups use.
// The mockups are dated around Tue 23 Dec 2025, so seeded dates sit in the past.
// WIPES every table first. Run with: npm run db:seed (add -- --yes for a non-local database).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { hashPassword } from 'better-auth/crypto';
import { sql } from 'drizzle-orm';
import sharp from 'sharp';
import * as schema from '../src/db/schema';
import type { ContentType, NoteType } from '../src/db/schema';
import { cardFieldsFromEntry, DEFAULT_NOTE_TYPE, defaultDeck } from '../src/lib/anki/cards';
import { zonedToUtc } from '../src/lib/calendar/zoned';
import { COURSES } from '../src/lib/courses';
import { ENVIRONMENT_TIME_ZONE } from '../src/lib/dates';
import { connect } from './db';

const url = new URL(process.env.DATABASE_URL ?? 'postgres://localhost');
const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed in production');
if (!isLocal && !process.argv.includes('--yes')) {
  console.error(`This wipes ${url.hostname}. Re-run with -- --yes if that is the dev branch.`);
  process.exit(1);
}
const usesBucket = !!process.env.NEON_STORAGE_BUCKET;

const { db, close } = connect();
const PASSWORD = 'bemki-dev-password';
const at = (iso: string, time = '18:00') => new Date(`${iso}T${time}:00Z`);
let guidN = 0;
const guid = () => `bk-seed${String(++guidN).padStart(6, '0')}`;

await db.execute(sql`TRUNCATE TABLE ${sql.join(
  [
    'feedback_reply', 'feedback_attachment', 'feedback', 'class_session', 'deck_mapping',
    'notification', 'homework_attachment', 'submission', 'homework', 'card', 'export_job', 'source_artifact',
    'reading_batch', 'content_entry', 'lesson', 'password_reset_link', 'invite', 'course_membership', 'course',
    'verification', 'session', 'account', '"user"',
  ].map((t) => sql.raw(t)),
  sql`, `,
)} CASCADE`);

// --- People --------------------------------------------------------------
const hash = await hashPassword(PASSWORD);
async function person(id: string, name: string, email: string, role: 'student' | 'teacher', isAdmin: boolean, locale: 'en' | 'pt-BR', joined: Date) {
  await db.insert(schema.user).values({ id, name, email, role, isAdmin, locale, onboardingCompleted: true, emailVerified: false, createdAt: joined });
  await db.insert(schema.account).values({ id: `acc-${id}`, accountId: id, providerId: 'credential', userId: id, password: hash, createdAt: joined });
}
await person('u-theo', 'Theo Banda', 'theo@example.com', 'student', true, 'en', at('2025-08-20'));
await db.update(schema.user).set({ calendarToken: 'c4Rk9tLm2v' }).where(sql`${schema.user.id} = 'u-theo'`);
await person('u-camila', 'Camila Rocha', 'camila@example.com', 'teacher', false, 'pt-BR', at('2025-09-02'));

// --- Courses, memberships, invites ---------------------------------------
const [pt, bemba] = await db.insert(schema.course).values(COURSES.map((c) => (c.code === 'bemba' ? { ...c, teacherName: 'Mwila' } : c))).returning();
await db.insert(schema.courseMembership).values([
  { courseId: pt.id, userId: 'u-theo', role: 'student' },
  { courseId: bemba.id, userId: 'u-theo', role: 'student' },
  { courseId: pt.id, userId: 'u-camila', role: 'teacher', joinedAt: at('2025-09-02') },
]);
await db.insert(schema.invite).values([
  { courseId: pt.id, token: 'p7Hs2kWd', createdBy: 'u-theo', createdAt: at('2025-08-20'), usedAt: at('2025-09-02'), usedBy: 'u-camila' },
  { courseId: bemba.id, token: 'r3Vb8nQe', createdBy: 'u-theo', createdAt: at('2025-08-20') },
]);

// --- PT-BR lessons ---------------------------------------------------------
type E = [ContentType, string, string, string?, string?];
const ptLessons: { date: string; entries: E[]; drafts?: number[]; cardStatus: 'suggested' | 'approved' | 'exported' }[] = [
  {
    date: '2025-12-23',
    cardStatus: 'suggested',
    drafts: [0, 1, 8],
    entries: [
      ['vocab', 'a geladeira', 'the fridge'],
      ['vocab', 'o guarda-chuva', 'the umbrella'],
      ['vocab', 'a panela', 'the pan', '', 'A panela está no fogão.'],
      ['vocab', 'o fogão', 'the stove'],
      ['vocab', 'a pia', 'the sink'],
      ['vocab', 'o armário', 'the cupboard'],
      ['vocab', 'a toalha', 'the towel'],
      ['vocab', 'o travesseiro', 'the pillow'],
      ['correction', 'Eu tenho 30 anos de idade', 'Eu tenho 30 anos', '“de idade” is redundant after “anos”'],
      ['correction', 'Eu sou com fome', 'Eu estou com fome', 'Hunger is a state: estar com fome'],
      ['correction', 'Eu fui no mercado', 'Eu fui ao mercado', 'Ir a + place in written Portuguese; “no” is common in speech'],
      ['correction', 'Ela é morando em São Paulo', 'Ela está morando em São Paulo', 'The continuous uses estar + gerúndio'],
      ['idiom', 'pisar na bola', 'to mess up', '', 'Ele pisou na bola com a namorada.'],
      ['idiom', 'chutar o balde', 'to give up on everything', '', 'Cansei e chutei o balde.'],
    ],
  },
  {
    date: '2025-12-18',
    cardStatus: 'approved',
    entries: [
      ['vocab', 'saudade', 'a longing for what is gone'],
      ['vocab', 'a padaria', 'the bakery'],
      ['vocab', 'o pão de queijo', 'cheese bread'],
      ['vocab', 'o troco', 'the change (money)'],
      ['vocab', 'a fila', 'the queue'],
      ['vocab', 'o caixa', 'the till; the cashier'],
      ['correction', 'Eu quero um pão francês, por favor, obrigado', 'Eu queria um pão francês, por favor', 'Queria is the polite way to order'],
      ['correction', 'Quanto custa isso aqui?', 'Quanto custa isso?', '“aqui” is fine in speech but not needed'],
      ['correction', 'Eu esqueci de meu troco', 'Eu esqueci o meu troco', 'Esquecer takes a direct object; esquecer-se de'],
      ['grammar', 'pretérito imperfeito', 'Ongoing or habitual past: what used to happen', '', 'Quando eu era criança, eu ia à padaria todo dia.'],
      ['grammar', 'queria (polite requests)', 'The imperfeito of querer softens a request', '', 'Eu queria dois cafés, por favor.'],
    ],
  },
  {
    date: '2025-12-11',
    cardStatus: 'approved',
    entries: [
      ['vocab', 'a praia', 'the beach'],
      ['vocab', 'o protetor solar', 'sunscreen'],
      ['vocab', 'a onda', 'the wave'],
      ['vocab', 'a areia', 'the sand'],
      ['vocab', 'o guarda-sol', 'the beach umbrella'],
      ['phrase', 'Vamos dar uma volta?', 'Shall we go for a walk?'],
      ['phrase', 'Tá calor demais', 'It’s way too hot'],
      ['cloze', 'Quando eu era criança, eu {{c1::morava}} perto da praia', '', 'I used to live near the beach'],
      ['cloze', 'Nós {{c1::íamos}} à praia todo domingo', '', 'We used to go to the beach every Sunday'],
    ],
  },
  {
    date: '2025-11-27',
    cardStatus: 'exported',
    entries: [
      ['vocab', 'o aniversário', 'the birthday'],
      ['vocab', 'o bolo', 'the cake'],
      ['vocab', 'a vela', 'the candle'],
      ['vocab', 'o presente', 'the present'],
      ['vocab', 'a festa', 'the party'],
      ['vocab', 'o convidado', 'the guest'],
      ['vocab', 'o brigadeiro', 'chocolate fudge ball'],
      ['correction', 'Eu fiz anos ontem', 'Eu fiz aniversário ontem', 'Both exist; fazer aniversário is more common in Brazil'],
      ['correction', 'Parabéns para você aniversário', 'Feliz aniversário', 'Parabéns alone also works'],
      ['correction', 'Eu vou fazer uma festa em sábado', 'Eu vou fazer uma festa no sábado', 'Days of the week take no/na'],
      ['idiom', 'fazer uma vaquinha', 'to chip in for something', '', 'Vamos fazer uma vaquinha para o presente.'],
      ['idiom', 'cair a ficha', 'for the penny to drop', '', 'Só agora caiu a ficha.'],
    ],
  },
];

const ptExportJob = '2025-12-12';
const [exportJob] = await db
  .insert(schema.exportJob)
  .values({ cardCount: 23, createdBy: 'u-theo', createdAt: at(ptExportJob, '20:15') })
  .returning();

for (const l of ptLessons) {
  const [lesson] = await db.insert(schema.lesson).values({ courseId: pt.id, date: l.date, createdBy: 'u-camila', createdAt: at(l.date, '16:05') }).returning();
  for (const [i, [type, text, translation, explanation = '', example = '']] of l.entries.entries()) {
    const status = l.drafts?.includes(i) ? 'draft' : 'ready';
    const entryValues = { lessonId: lesson.id, type, text, translation, explanation, example, status, position: i, createdBy: 'u-camila', createdAt: at(l.date, '16:10') } as const;
    const [entry] = await db.insert(schema.contentEntry).values(entryValues).returning();
    if (status === 'draft') continue;
    const fields = cardFieldsFromEntry(entry);
    await db.insert(schema.card).values({
      guid: guid(),
      courseId: pt.id,
      lessonId: lesson.id,
      noteType: DEFAULT_NOTE_TYPE[type] as NoteType,
      deck: defaultDeck(pt.deckPrefix, type),
      contentType: type,
      contentEntryId: entry.id,
      status: l.cardStatus,
      approvedAt: l.cardStatus === 'suggested' ? null : at(l.date, '21:00'),
      exportedAt: l.cardStatus === 'exported' ? at(ptExportJob, '20:15') : null,
      lastExportJobId: l.cardStatus === 'exported' ? exportJob.id : null,
      createdAt: at(l.date, '16:10'),
      ...fields,
    });
  }
}

// --- Bemba lessons and screenshots ------------------------------------------
const bembaWords: [string, string, string?][] = [
  ['Mwashibukeni', 'Good morning (to several people, or politely)', 'Reply: Eya mukwai'],
  ['Muli shani?', 'How are you?', 'Plural or polite'],
  ['Bwino', 'Fine, well'],
  ['Natotela', 'Thank you'],
  ['Eya mukwai', 'Yes (polite)'],
  ['Awe', 'No'],
  ['Shalenipo', 'Goodbye (said by the one leaving)'],
  ['Endeni bwino', 'Go well (said to those leaving)'],
  ['amenshi', 'water', 'Class 6, no singular'],
  ['icakulya', 'food', 'Plural: ifyakulya'],
  ["ing'anda", 'house', "Plural: amang'anda"],
  ['umuntu', 'person', 'Plural: abantu'],
  ['umwana', 'child', 'Plural: abana'],
  ['imbwa', 'dog'],
  ['inkoko', 'chicken'],
  ['isabi', 'fish', 'Plural: amasabi'],
  ['icitabo', 'book', 'Plural: ifitabo'],
  ['ukulya', 'to eat'],
  ['ukunwa', 'to drink'],
  ['ukwenda', 'to walk'],
  ['ukusambilila', 'to learn'],
  ['ukwisa', 'to come'],
  ['ukuya', 'to go'],
  ['akasuba', 'the sun'],
  ['umweshi', 'the moon; month'],
  ['imfula', 'rain'],
  ['ubushiku', 'night'],
  ['umulilo', 'fire'],
  ['umusumba', 'town'],
  ['Ndefwaya amenshi', 'I want water'],
  ['Ishina lyandi ni Theo', 'My name is Theo'],
  ['Ndi uwa ku Lusaka', 'I am from Lusaka'],
  ['Mwapoleni', 'Greetings (afternoon)', 'Reply: Eya mukwai, mwapoleni'],
  ['umo', 'one'],
];
let wordIdx = 0;
const nextWords = (n: number) => Array.from({ length: n }, () => bembaWords[wordIdx++ % bembaWords.length]);

const localRoot = path.join(process.cwd(), '.data', 'storage');
async function slideImage(key: string, title: string, lines: string[]) {
  if (usesBucket) return; // seed images only for local disk storage
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&#39;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">
    <rect width="1280" height="720" fill="#ffffff"/>
    <rect x="0" y="0" width="1280" height="96" fill="#1f6f5c"/>
    <text x="64" y="62" font-family="Helvetica, Arial" font-size="36" fill="#ffffff">${esc(title)}</text>
    ${lines.map((l, i) => `<text x="64" y="${200 + i * 72}" font-family="Helvetica, Arial" font-size="40" fill="#222">${esc(l)}</text>`).join('')}
    <text x="1180" y="690" font-family="Helvetica, Arial" font-size="20" fill="#999">Preply</text>
  </svg>`;
  const file = path.join(localRoot, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, await sharp(Buffer.from(svg)).png().toBuffer());
}

const bembaLessons: { date: string; shots: number; cards: number; state: 'waiting' | 'suggested' | 'approved' | 'exported' }[] = [
  { date: '2025-12-22', shots: 6, cards: 0, state: 'waiting' },
  { date: '2025-12-15', shots: 9, cards: 13, state: 'suggested' },
  { date: '2025-12-08', shots: 7, cards: 10, state: 'approved' },
  { date: '2025-11-24', shots: 8, cards: 11, state: 'exported' },
];

for (const l of bembaLessons) {
  const [lesson] = await db.insert(schema.lesson).values({ courseId: bemba.id, date: l.date, createdBy: 'u-theo', createdAt: at(l.date, '19:00') }).returning();
  const read = l.state !== 'waiting';
  const [batch] = read
    ? await db.insert(schema.readingBatch).values({ formatVersion: 1, createdBy: 'u-theo', downloadedAt: at(l.date, '20:00'), importedAt: at(l.date, '20:40') }).returning()
    : [undefined];
  // Spread the cards over the screenshots; a title slide gets none.
  const words = nextWords(l.cards || l.shots * 2);
  const perShot = Array.from({ length: l.shots }, (_, i) => (i === 0 ? [] : words.filter((_, w) => w % (l.shots - 1) === i - 1)));
  for (let i = 0; i < l.shots; i++) {
    const id = crypto.randomUUID();
    const key = `screenshots/${id}.png`;
    const slideWords = i === 0 ? [] : perShot[i];
    const lines = i === 0 ? ['Lesson ' + (bembaLessons.length - bembaLessons.indexOf(l) + 4), 'Ichibemba'] : slideWords.map(([b, e]) => `${b} = ${e}`);
    await slideImage(key, i === 0 ? 'Chibemba with Mwila' : `Slide ${i + 1}`, lines);
    await db.insert(schema.sourceArtifact).values({
      id,
      courseId: bemba.id,
      lessonId: lesson.id,
      storageKey: key,
      filename: `Screenshot ${l.date} at 19.${String(10 + i).padStart(2, '0')}.png`,
      contentType: 'image/png',
      size: 182_000 + i * 731,
      status: read ? 'read' : 'waiting',
      batchId: batch?.id,
      extractedText: read ? lines.join('\n') : null,
      uploadedBy: 'u-theo',
      createdAt: at(l.date, '19:0' + (i % 10)),
      readAt: read ? at(l.date, '20:40') : null,
    });
    if (!read || i === 0) continue;
    for (const [front, back, notes = ''] of slideWords) {
      const type: ContentType = front.includes(' ') ? 'phrase' : 'vocab';
      await db.insert(schema.card).values({
        guid: guid(),
        courseId: bemba.id,
        lessonId: lesson.id,
        noteType: DEFAULT_NOTE_TYPE[type],
        deck: defaultDeck(bemba.deckPrefix, type),
        contentType: type,
        front,
        back,
        notes,
        status: l.state as 'suggested' | 'approved' | 'exported',
        sourceArtifactId: id,
        batchId: batch?.id,
        approvedAt: l.state === 'suggested' ? null : at(l.date, '21:00'),
        exportedAt: l.state === 'exported' ? at(ptExportJob, '20:15') : null,
        lastExportJobId: l.state === 'exported' ? exportJob.id : null,
        createdAt: at(l.date, '20:40'),
      });
    }
  }
}

// --- Homework --------------------------------------------------------------
await db.insert(schema.homework).values([
  { courseId: pt.id, title: 'Write six sentences using the pretérito imperfeito', instructions: 'Write about what you used to do as a child: where you lived, what you ate, where you went on holiday. Six sentences, each with a different verb.', dueDate: '2025-12-26', status: 'not_started', createdBy: 'u-camila', createdAt: at('2025-12-18', '16:00') },
  { courseId: bemba.id, title: 'Record the greetings dialogue from lesson 7', instructions: 'Record yourself reading both parts of the morning greetings dialogue. Keep it under two minutes.', dueDate: '2025-12-29', status: 'in_progress', createdBy: 'u-theo', createdAt: at('2025-12-15', '21:00') },
  { courseId: pt.id, title: 'Read the short text about Carnaval and answer the questions', instructions: 'Read the text, then answer the five questions in full sentences.', dueDate: '2026-01-09', status: 'not_started', createdBy: 'u-camila', createdAt: at('2025-12-23', '16:00') },
  { courseId: bemba.id, title: 'Learn the numbers 1 to 20', instructions: 'Be ready to count to 20 and back in class.', dueDate: '2026-01-12', status: 'not_started', createdBy: 'u-theo', createdAt: at('2025-12-22', '20:00') },
]);

// --- Classes: PT-BR on Tue and Thu, 15:00–16:00 in this machine's zone -------
const tz = ENVIRONMENT_TIME_ZONE;
await db.update(schema.course).set({ schedule: { days: [2, 4], start: '15:00', end: '16:00', timeZone: tz } }).where(sql`${schema.course.id} = ${pt.id}`);
const classDates = ['2025-11-27', '2025-12-02', '2025-12-04', '2025-12-09', '2025-12-11', '2025-12-16', '2025-12-18', '2025-12-23'];
let classN = 0;
const classUid = () => `class-seed-${++classN}@bemki`;
for (const d of classDates) {
  await db.insert(schema.classSession).values({ uid: classUid(), courseId: pt.id, slotDate: d, startsAt: zonedToUtc(d, '15:00', tz), endsAt: zonedToUtc(d, '16:00', tz), createdAt: at('2025-11-20') });
}
// Thu 25 Dec moved to Tue 30 Dec by Camila on Mon 22 Dec; the usual Tue 30 Dec slot gave way to it.
await db.insert(schema.classSession).values([
  {
    uid: classUid(),
    courseId: pt.id,
    slotDate: '2025-12-25',
    startsAt: zonedToUtc('2025-12-30', '15:00', tz),
    endsAt: zonedToUtc('2025-12-30', '16:00', tz),
    sequence: 1,
    movedFrom: zonedToUtc('2025-12-25', '15:00', tz),
    movedBy: 'u-camila',
    movedAt: at('2025-12-22', '14:00'),
    createdAt: at('2025-11-20'),
  },
  { uid: classUid(), courseId: pt.id, slotDate: '2025-12-30', startsAt: zonedToUtc('2025-12-30', '15:00', tz), endsAt: zonedToUtc('2025-12-30', '16:00', tz), cancelledAt: at('2025-12-22', '14:00'), sequence: 1, createdAt: at('2025-11-20') },
]);

// --- Tags on a few cards, and the export history -----------------------------
await db.execute(sql`UPDATE card SET tags = '{cozinha}' WHERE front IN ('a geladeira', 'a panela', 'o fogão', 'a pia')`);
await db.execute(sql`UPDATE card SET tags = '{greetings}' WHERE front IN ('Mwashibukeni', 'Muli shani?', 'Mwapoleni', 'Shalenipo')`);
const exported = await db.execute<{ id: string; code: string }>(
  sql`SELECT card.id, course.code FROM card JOIN course ON course.id = card.course_id WHERE card.status = 'exported'`,
);
const exportedRows = (exported as unknown as { rows: { id: string; code: string }[] }).rows ?? (exported as unknown as { id: string; code: string }[]);
const perCourse = exportedRows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.code]: (m[r.code] ?? 0) + 1 }), {});
await db
  .update(schema.exportJob)
  .set({ cardIds: exportedRows.map((r) => r.id), cardCount: exportedRows.length, byCourse: perCourse })
  .where(sql`${schema.exportJob.id} = ${exportJob.id}`);

// --- Feedback (3 new, as in the mockups) --------------------------------------
const [lesson23] = await db.select().from(schema.lesson).where(sql`${schema.lesson.date} = '2025-12-23' and ${schema.lesson.courseId} = ${pt.id}`);
const [bug] = await db
  .insert(schema.feedback)
  .values({
    userId: 'u-camila',
    type: 'bug',
    did: 'Pasted 12 lines from my notes into Bulk paste on the Tue 23 Dec lesson',
    expected: 'All 12 items in the preview',
    happened: 'Only 9 showed. The three lines starting with “ã” were left out, with no message',
    page: `/lessons/${lesson23.id}`,
    createdAt: at('2025-12-23', '16:42'),
  })
  .returning();
await db.insert(schema.feedback).values([
  { userId: 'u-camila', type: 'feature', description: 'Let me paste my lesson notes as they are, with headings like “Vocab:” and “Correções:”, instead of putting | between the parts. I already write them that way in Google Docs.', rating: 4, page: '/lessons', createdAt: at('2025-12-23', '17:05') },
  { userId: 'u-theo', type: 'feature', description: 'Sort the card inbox by lesson date, so cards from one class stay together', rating: 3, page: '/inbox', createdAt: at('2025-12-21', '20:10') },
  { userId: 'u-theo', type: 'feature', description: 'Show the next class on the dashboard', rating: 4, status: 'planned', page: '/', createdAt: at('2025-12-10', '19:00') },
  { userId: 'u-camila', type: 'bug', did: 'Opened a lesson on my phone', expected: 'The items list', happened: 'The bulk paste button covered the last item', status: 'done', page: '/lessons', createdAt: at('2025-12-02', '15:30') },
  { userId: 'u-theo', type: 'feature', description: 'Spaced repetition inside Bemki', rating: 1, status: 'wont_do', page: '/', createdAt: at('2025-11-30', '21:00') },
]);
if (!usesBucket) {
  const key = `feedback/${crypto.randomUUID()}.png`;
  await slideImage(key, 'Bulk paste', ['9 items ready to add', 'a geladeira = the fridge', '…']);
  await db.insert(schema.feedbackAttachment).values({ feedbackId: bug.id, kind: 'screenshot', storageKey: key, filename: 'screenshot.png', contentType: 'image/png', size: 219_000, createdAt: at('2025-12-23', '16:42') });
}

// --- Notifications (3 unread for Theo) ---------------------------------------
const [lesson18] = await db.select().from(schema.lesson).where(sql`${schema.lesson.date} = '2025-12-18' and ${schema.lesson.courseId} = ${pt.id}`);
const [carnaval] = await db.select().from(schema.homework).where(sql`${schema.homework.title} like '%Carnaval%'`);
await db.insert(schema.notification).values([
  { userId: 'u-theo', kind: 'lesson_content', data: { name: 'Camila Rocha', count: 11, date: '2025-12-23' }, href: `/lessons/${lesson23.id}`, groupKey: `lesson:${lesson23.id}`, createdAt: at('2025-12-23', '16:40') },
  { userId: 'u-theo', kind: 'homework_set', data: { name: 'Camila Rocha', title: 'Read the short text about Carnaval and answer the questions' }, href: `/homework/${carnaval.id}`, createdAt: at('2025-12-23', '16:00') },
  { userId: 'u-theo', kind: 'cards_imported', data: { count: 13, date: '2025-12-15' }, href: '/inbox', createdAt: at('2025-12-15', '20:40') },
  { userId: 'u-theo', kind: 'lesson_content', data: { name: 'Camila Rocha', count: 11, date: '2025-12-18' }, href: `/lessons/${lesson18.id}`, readAt: at('2025-12-18', '21:00'), createdAt: at('2025-12-18', '16:30') },
]);

await close();
console.log(`Seeded. Sign in as theo@example.com or camila@example.com with "${PASSWORD}".`);
console.log('Open Bemba invite: /invite/r3Vb8nQe');
