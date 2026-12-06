/**
 * Tests for the composers' side of unsent drafts (WFE-465): restoring into an
 * opened box, discard, send, and noting the composers that closed.
 */
import { describe, expect, it } from 'vitest';

import { anonKey } from './anonAccount';
import { type AppState, initialAppState } from './appState';
import { composerSnapshots, discardedFields, openedFields, touchedFields } from './composerDrafts';
import { composerWindowOpen } from './composerWindow';
import type { ComposerFields } from './draft';
import { draftFields } from './drafts';
import { type AppAction, appReducer } from './reducer';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import { savedDraft } from '../test/draftShelf';

const LAIN: StoredAccount = {
  key: accountKey('https://wired.example', '1'),
  origin: 'https://wired.example',
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

const PREFILL: ComposerFields = { text: '', spoiler: '', visibility: 'public' };

/** Lain signed in with one composer open, and its window id. */
function composing(): { readonly state: AppState; readonly id: string } {
  const signedIn = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [LAIN],
    activeKey: LAIN.key,
  });
  const state = appReducer(signedIn, {
    type: 'windows',
    action: composerWindowOpen(LAIN, signedIn.windows.windows),
  });
  return { state, id: state.windows.activeId };
}

/** {@link state} after {@link actions}. */
function after(state: AppState, ...actions: readonly AppAction[]): AppState {
  return actions.reduce(appReducer, state);
}

describe('the fields of an opened box', () => {
  it('remembers the prefill when there is no draft, once', () => {
    const opened = openedFields({ ...PREFILL, text: 'initial' }, null);

    expect(opened.memory).toStrictEqual({
      opened: { ...PREFILL, text: 'initial' },
      restored: null,
      touched: false,
    });
    expect(openedFields(opened, savedDraft())).toBe(opened);
  });

  it('puts the draft in place of the prefill', () => {
    const saved = savedDraft({ spoiler: 'cw', hadMedia: true });
    const opened = openedFields({ ...PREFILL, text: 'initial' }, saved);

    expect(opened).toMatchObject({ text: 'half a thought', spoiler: 'cw' });
    expect(opened.memory?.restored).toStrictEqual({ hadMedia: true });
  });

  it('keeps a moved-in line under the draft, and counts it as the reader’s own', () => {
    const moved = { ...PREFILL, text: 'typed', moved: true };

    expect(openedFields(moved, savedDraft()).text).toBe('half a thought\ntyped');
    expect(openedFields(moved, null).memory?.opened.text).toBe('');
  });

  it('restores the draft’s language, unless one was picked on opening', () => {
    const saved = savedDraft({ language: 'de' });
    const restored = openedFields(PREFILL, saved);

    expect(restored.language).toBe('de');
    expect(discardedFields(restored).language).toBeUndefined();
    expect(openedFields({ ...PREFILL, language: 'ja' }, saved).language).toBe('ja');
    expect(openedFields(PREFILL, savedDraft())).not.toHaveProperty('language');
  });

  it('restores the draft’s recipients, and discards them again', () => {
    const kept = { all: ['lain', 'bob'], addressed: ['lain'] };
    const restored = openedFields(PREFILL, savedDraft({ recipients: kept }));

    expect(restored.recipients).toStrictEqual(kept);
    expect(discardedFields(restored).recipients).toBeUndefined();
    expect(openedFields(PREFILL, savedDraft())).not.toHaveProperty('recipients');
  });

  it('puts the draft’s recipients over the ones the box opened with', () => {
    const opened = { ...PREFILL, recipients: { all: ['lain', 'bob'], addressed: ['lain', 'bob'] } };
    const kept = { all: ['lain', 'bob'], addressed: ['bob'] };

    expect(openedFields(opened, savedDraft({ recipients: kept })).recipients).toStrictEqual(kept);
    expect(openedFields(opened, savedDraft()).recipients).toStrictEqual(opened.recipients);
  });

  it('keeps recipients in a draft only when there are some', () => {
    const kept = { all: ['lain'], addressed: ['lain'] };
    const restored = openedFields(PREFILL, savedDraft({ recipients: kept }));

    expect(draftFields(restored).recipients).toStrictEqual(kept);
    expect(draftFields({ ...restored, recipients: { all: [], addressed: [] } })).not.toHaveProperty(
      'recipients',
    );
    expect(draftFields(PREFILL)).not.toHaveProperty('recipients');
  });

  it('marks and discards only a box that was opened', () => {
    expect(touchedFields(PREFILL)).toBe(PREFILL);
    expect(discardedFields(PREFILL)).toBe(PREFILL);

    const touched = touchedFields(openedFields(PREFILL, null));

    expect(touched.memory?.touched).toBe(true);
    expect(touchedFields(touched)).toBe(touched);
  });
});

describe('the composer actions of drafts', () => {
  it('restores, then discards back to the prefill', () => {
    const { state, id } = composing();
    const restored = after(state, { type: 'composerOpened', windowId: id, saved: savedDraft() });
    const discarded = after(restored, { type: 'composerDiscard', windowId: id });

    expect(restored.composers.get(id)?.text).toBe('half a thought');
    expect(discarded.composers.get(id)?.text).toBe('');
    expect(discarded.composers.get(id)?.memory?.restored).toBeNull();
  });

  it('notes a composer closed without sending, until it is kept', () => {
    const { state, id } = composing();
    const closed = after(
      state,
      { type: 'composerOpened', windowId: id, saved: null },
      { type: 'composerEdit', windowId: id, patch: { text: 'bye' } },
      { type: 'windows', action: { type: 'close', id } },
    );

    expect(closed.closedDrafts).toStrictEqual([
      expect.objectContaining({ accountKey: LAIN.key, context: 'new', engaged: true }),
    ]);

    const kept = after(closed, { type: 'draftsKept' });

    expect(kept.closedDrafts).toStrictEqual([]);
    expect(after(kept, { type: 'draftsKept' })).toBe(kept);
  });

  it('leaves nothing to save after a send', () => {
    const { state, id } = composing();
    const sent = after(
      state,
      { type: 'composerAppend', windowId: id, text: 'hi' },
      { type: 'composerSent', windowId: id },
    );

    expect(sent.composers.get(id)).toMatchObject({ text: '', moved: false });
    expect(composerSnapshots(sent)).toStrictEqual([expect.objectContaining({ engaged: false })]);
  });

  it('snapshots nothing for a box nobody can keep', () => {
    const { state, id } = composing();
    const opened = after(state, { type: 'composerOpened', windowId: id, saved: null });
    const windows = (key: string | null): AppState => ({
      ...opened,
      windows: {
        ...opened.windows,
        windows: opened.windows.windows.map((win) => ({
          ...win,
          ref: { ...win.ref, accountKey: key },
        })),
      },
    });

    expect(composerSnapshots(windows(null))).toStrictEqual([]);
    expect(composerSnapshots(windows(anonKey(LAIN.origin)))).toStrictEqual([]);
    expect(composerSnapshots({ ...opened, windows: initialAppState().windows })).toStrictEqual([]);
    expect(composerSnapshots(opened, () => false)).toStrictEqual([]);
  });

  it('remembers that a restored draft had attachments', () => {
    const { state, id } = composing();
    const saved = savedDraft({ hadMedia: true });
    const opened = after(state, { type: 'composerOpened', windowId: id, saved });

    expect(composerSnapshots(opened)).toStrictEqual([
      expect.objectContaining({ engaged: true, hadMedia: true }),
    ]);
  });
});
