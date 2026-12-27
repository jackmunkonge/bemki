import { expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeCard, makeLesson, makeScreenshot, makeWorld } from '@/test/fixtures';
import { cardsWaitingByCourse, navCounts } from './counts';

it("counts what waits in the given courses, and feedback for admins only", async () => {
  const { pt, bemba, student, teacher, outsider } = await makeWorld();
  const lesson = await makeLesson(bemba.id);
  await makeScreenshot(bemba.id, lesson.id);
  await makeScreenshot(bemba.id, lesson.id, { status: 'read' });
  await makeCard(pt.id);
  await makeCard(bemba.id);
  await makeCard(pt.id, { status: 'approved' });
  await db.insert(schema.homework).values([
    { courseId: pt.id, title: 'open', dueDate: '2025-12-30' },
    { courseId: pt.id, title: 'done', dueDate: '2025-12-30', status: 'done' },
  ]);
  await db.insert(schema.feedback).values([{ type: 'bug' }, { type: 'bug', status: 'done' }]);

  expect(await navCounts(student, [pt.id, bemba.id])).toEqual({ capture: 1, inbox: 2, homework: 1, unread: 0, feedback: 1 });
  // One class at a time: only that class's work is counted.
  expect(await navCounts(student, [pt.id])).toEqual({ capture: 0, inbox: 1, homework: 1, unread: 0, feedback: 1 });
  expect(await cardsWaitingByCourse([pt.id, bemba.id])).toEqual({ [pt.id]: 1, [bemba.id]: 1 });
  expect(await navCounts(teacher, [pt.id])).toEqual({ capture: 0, inbox: 1, homework: 1, unread: 0, feedback: 0 });
  expect(await navCounts(outsider, [])).toEqual({ capture: 0, inbox: 0, homework: 0, unread: 0, feedback: 0 });
});
