import { beforeEach, describe, expect, it } from 'vitest';
import { cardById, makeCard, makeWorld, signInAs } from '@/test/fixtures';
import { addTagsToCards, approveCards, deleteCards, mergeCards, setCardsDeck, setCardsNoteType, unapproveCards, updateCard, type CardEdit } from './cards';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
  await signInAs(w.student);
});

const edit: CardEdit = { front: 'o fogão', back: 'the stove', notes: '', noteType: 'basic', deck: 'PT-BR::Vocab', tags: [] };

describe('access', () => {
  it('refuses teachers', async () => {
    const card = await makeCard(w.pt.id);
    await signInAs(w.teacher);
    await expect(approveCards([card.id])).rejects.toThrow('Students only');
    await expect(updateCard(card.id, edit)).rejects.toThrow('Students only');
    await expect(deleteCards([card.id])).rejects.toThrow('Students only');
    await expect(unapproveCards([card.id])).rejects.toThrow('Students only');
    expect(await cardById(card.id)).toEqual(card);
  });
});

describe('updateCard', () => {
  it('saves trimmed fields and tidies tags, keeping the GUID', async () => {
    const card = await makeCard(w.pt.id);
    expect(await updateCard(card.id, { ...edit, front: '  o fogão ', tags: ['in the kitchen', 'in the  kitchen', 'home'] })).toEqual({});
    expect(await cardById(card.id)).toMatchObject({ front: 'o fogão', back: 'the stove', tags: ['in_the_kitchen', 'home'], guid: card.guid, status: 'suggested' });
  });

  it('puts an exported card back in the export backlog', async () => {
    const card = await makeCard(w.pt.id, { status: 'exported' });
    await updateCard(card.id, edit);
    expect(await cardById(card.id)).toMatchObject({ status: 'approved', guid: card.guid });
  });

  it('refuses a cloze card with no gap, and a card that is gone', async () => {
    const card = await makeCard(w.pt.id);
    expect(await updateCard(card.id, { ...edit, noteType: 'cloze' })).toEqual({ error: 'cloze' });
    expect((await cardById(card.id))?.front).toBe('a geladeira');
    expect(await updateCard('nope', edit)).toEqual({ error: 'missing' });
  });

  it('rejects an empty front and a deck with quotes', async () => {
    const card = await makeCard(w.pt.id);
    await expect(updateCard(card.id, { ...edit, front: '  ' })).rejects.toThrow();
    await expect(updateCard(card.id, { ...edit, deck: 'My "deck"' })).rejects.toThrow();
  });
});

describe('approveCards', () => {
  it('approves suggested cards and skips cloze cards with no gap', async () => {
    const good = await makeCard(w.pt.id);
    const cloze = await makeCard(w.pt.id, { noteType: 'cloze', front: 'Eu {{c1::morava}} lá' });
    const broken = await makeCard(w.pt.id, { noteType: 'cloze', front: 'Eu morava lá' });
    expect(await approveCards([good.id, cloze.id, broken.id])).toEqual({ approved: 2, skipped: 1 });
    const saved = await cardById(good.id);
    expect(saved?.status).toBe('approved');
    expect(saved?.approvedAt).toBeInstanceOf(Date);
    expect((await cardById(broken.id))?.status).toBe('suggested');
  });

  it('leaves exported cards alone', async () => {
    const card = await makeCard(w.pt.id, { status: 'exported' });
    expect(await approveCards([card.id])).toEqual({ approved: 0, skipped: 0 });
    expect((await cardById(card.id))?.status).toBe('exported');
  });
});

describe('unapproveCards', () => {
  it('puts approved cards back in the inbox', async () => {
    const card = await makeCard(w.pt.id);
    await approveCards([card.id]);
    expect(await unapproveCards([card.id])).toEqual({ restored: 1 });
    expect(await cardById(card.id)).toMatchObject({ status: 'suggested', approvedAt: null, guid: card.guid });
  });

  it('leaves cards that have been in an export alone, even when approved again', async () => {
    const exported = await makeCard(w.pt.id, { status: 'exported', exportedAt: new Date() });
    const edited = await makeCard(w.pt.id, { status: 'approved', exportedAt: new Date() });
    expect(await unapproveCards([exported.id, edited.id])).toEqual({ restored: 0 });
    expect((await cardById(edited.id))?.status).toBe('approved');
  });
});

describe('bulk edits', () => {
  it('sets the note type, but cloze only where there is a gap', async () => {
    const plain = await makeCard(w.pt.id);
    const gap = await makeCard(w.pt.id, { front: 'Eu {{c1::morava}} lá' });
    expect(await setCardsNoteType([plain.id, gap.id], 'cloze')).toEqual({ changed: 1 });
    expect((await cardById(plain.id))?.noteType).toBe('basic');
    expect((await cardById(gap.id))?.noteType).toBe('cloze');
    await expect(setCardsNoteType([plain.id], 'made-up')).rejects.toThrow();
  });

  it('re-queues only exported cards whose note type changed', async () => {
    const changed = await makeCard(w.pt.id, { status: 'exported' });
    const same = await makeCard(w.pt.id, { status: 'exported', noteType: 'basic-reversed' });
    const suggested = await makeCard(w.pt.id);
    await setCardsNoteType([changed.id, same.id, suggested.id], 'basic-reversed');
    expect(await cardById(changed.id)).toMatchObject({ noteType: 'basic-reversed', status: 'approved', guid: changed.guid });
    expect((await cardById(same.id))?.status).toBe('exported');
    expect(await cardById(suggested.id)).toMatchObject({ noteType: 'basic-reversed', status: 'suggested' });
  });

  it('adds tags without repeats, and re-queues only exported cards that changed', async () => {
    const changed = await makeCard(w.pt.id, { status: 'exported', tags: ['home'] });
    const same = await makeCard(w.pt.id, { status: 'exported', tags: ['kitchen'] });
    await addTagsToCards([changed.id, same.id], ['kitchen']);
    expect(await cardById(changed.id)).toMatchObject({ tags: ['home', 'kitchen'], status: 'approved' });
    expect(await cardById(same.id)).toMatchObject({ tags: ['kitchen'], status: 'exported' });
  });

  it('moves cards to a deck, and re-queues only exported cards that moved', async () => {
    const moved = await makeCard(w.pt.id, { status: 'exported' });
    const same = await makeCard(w.pt.id, { status: 'exported', deck: 'Mine' });
    await setCardsDeck([moved.id, same.id], ' Mine ');
    expect(await cardById(moved.id)).toMatchObject({ deck: 'Mine', status: 'approved' });
    expect((await cardById(same.id))?.status).toBe('exported');
  });

  it('deletes suggested and approved cards but never exported ones', async () => {
    const suggested = await makeCard(w.pt.id);
    const approved = await makeCard(w.pt.id, { status: 'approved' });
    const exported = await makeCard(w.pt.id, { status: 'exported' });
    expect(await deleteCards([suggested.id, approved.id, exported.id])).toEqual({ deleted: 2 });
    expect(await cardById(exported.id)).toBeDefined();
  });
});

describe('mergeCards', () => {
  it('keeps the exported card and its GUID, folding in what the others add', async () => {
    const older = await makeCard(w.pt.id, { back: 'refrigerator', notes: 'feminine', tags: ['home'], createdAt: new Date('2025-01-01') });
    const keep = await makeCard(w.pt.id, { status: 'exported', notes: 'noun', tags: ['kitchen'], createdAt: new Date('2025-02-01') });
    expect(await mergeCards([older.id, keep.id])).toEqual({ merged: 1, keptId: keep.id });
    expect(await cardById(older.id)).toBeUndefined();
    expect(await cardById(keep.id)).toMatchObject({ guid: keep.guid, back: 'the fridge', notes: 'noun\nfeminine\nrefrigerator', tags: ['kitchen', 'home'], status: 'approved' });
  });

  it('never deletes an exported card', async () => {
    const a = await makeCard(w.pt.id, { status: 'exported' });
    const b = await makeCard(w.pt.id, { status: 'exported' });
    expect((await mergeCards([a.id, b.id])).merged).toBe(0);
    expect(await cardById(a.id)).toBeDefined();
    expect(await cardById(b.id)).toBeDefined();
  });

  it('refuses cards from different courses and does nothing for one card', async () => {
    const a = await makeCard(w.pt.id);
    const b = await makeCard(w.bemba.id);
    await expect(mergeCards([a.id, b.id])).rejects.toThrow('different courses');
    expect(await mergeCards([a.id])).toEqual({ merged: 0 });
  });
});
