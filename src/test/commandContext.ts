/**
 * The shared CommandContext stub builder (AGENTS.md "Testing"): command tests
 * get a complete context — an empty registry, a fresh initialAppState and its
 * window list, in-memory stores, the example build config and a fixed `now` —
 * and hand the callbacks they assert on in as overrides. Widening
 * CommandContext therefore only ever changes this file, not every command test.
 */
import { vi } from 'vitest';

import { fakeMatrixSession } from './fakeMatrixSession';
import { fakeReactionSender } from './fakeReactionSender';
import { TEST_DATE } from './fixtures';
import { createAccountStore } from '../accounts/accountStore';
import { createSyncStore } from '../accounts/syncPrefs';
import type { Keymap } from '../commands/bindingTypes';
import type { CommandContext, Registry } from '../commands/types';
import type { WiredConfig } from '../config/schema';
import type { MatrixSignOutCalls } from '../lib/matrixSignOut';
import type { VerifyCalls } from '../lib/verifyStart';
import { initialAppState } from '../state/appState';
import { withPendingMedia } from '../state/draft';
import { type StorageBackend, createStore } from '../storage/store';

/** The example build-time configuration (wired.config.example.json). */
const EXAMPLE_CONFIG: WiredConfig = {
  appName: 'WIRED',
  instances: { mode: 'same-origin' },
};

/** The moment {@link fakeCommandContext}'s `now` reports: the fixtures' date. */
const FIXED_NOW = new Date(TEST_DATE);

/** The page the stub pretends to be on. */
const EXAMPLE_PAGE = { origin: 'https://wired.example', pathname: '/' };

/** The registry with no commands in it: tests override it when they need one. */
const EMPTY_REGISTRY: Registry = { commands: [], byName: new Map() };

/** A keymap with nothing bound (WFE-311: command rows are described against one). */
export const EMPTY_KEYMAP: Keymap = { insert: new Map(), navigation: new Map(), problems: [] };

/**
 * The key-binding stub a context carries by default (WFE-130): nothing bound,
 * chords taken as typed unless blank. Command tests that care about chord
 * rules hand in their own; the real ones are wired in src/app.
 */
const INERT_KEYS: CommandContext['keys'] = {
  parseChord: (text: string): string | null => (text === '' ? null : text),
  blocksTyping: (): boolean => false,
  keymap: EMPTY_KEYMAP,
};

/**
 * The pending-media stub a context carries: recorded pick and clear, nothing
 * waiting (WFE-126). {@link overrides} replaces the entries it names.
 */
export function fakeAttachments(
  overrides: Partial<CommandContext['attachments']> = {},
): CommandContext['attachments'] {
  return { pick: vi.fn(), clear: vi.fn(), pending: [], ...overrides };
}

/** An in-memory {@link StorageBackend} over a Map; nothing reaches storage. */
function memoryBackend(): StorageBackend {
  const entries = new Map<string, string>();

  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  };
}

/** The four persisted stores, each over its own fresh in-memory backend. */
function inMemoryStores(): CommandContext['stores'] {
  return {
    apps: createStore('apps', memoryBackend()),
    login: createStore('login', memoryBackend()),
    accounts: createAccountStore(createStore('accounts', memoryBackend())),
    settings: createStore('settings', memoryBackend()),
    sync: createSyncStore(createStore('sync', memoryBackend())),
    profiles: createStore('profiles', memoryBackend()),
  };
}

/**
 * A complete CommandContext for tests: every callback a `vi.fn()` stub, `post`
 * resolving to no error, `state` a fresh initialAppState with its window list,
 * `now` the fixtures' date, and the stores in-memory. Each entry of
 * {@link overrides} replaces the field it names.
 */
export function fakeCommandContext(overrides: Partial<CommandContext> = {}): CommandContext {
  const state = initialAppState();
  const attachments = overrides.attachments ?? fakeAttachments();

  return {
    print: vi.fn(),
    registry: EMPTY_REGISTRY,
    windows: state.windows,
    dispatchWindows: vi.fn(),
    clearActiveWindow: vi.fn(),
    state,
    dispatch: vi.fn(),
    now: vi.fn<CommandContext['now']>().mockReturnValue(FIXED_NOW),
    post: vi.fn<CommandContext['post']>().mockResolvedValue(null),
    setInput: vi.fn(),
    line: '',
    attachments,
    carryMedia: async (draft) =>
      await Promise.resolve({
        kind: 'carried',
        draft: withPendingMedia(draft, attachments.pending),
      }),
    keys: INERT_KEYS,
    matrixSession: (accountKey) => fakeMatrixSession(overrides.state ?? state, accountKey),
    toggleMatrixReaction: fakeReactionSender(overrides.state ?? state),
    setMatrixPresence: vi.fn<CommandContext['setMatrixPresence']>().mockResolvedValue(null),
    verify: {
      refusal: vi.fn<VerifyCalls['refusal']>().mockReturnValue(null),
      start: vi.fn<VerifyCalls['start']>().mockResolvedValue({
        ok: true,
        sessionId: 'session-1',
        user: '@lain:wired.example',
      }),
      restoreKeys: vi.fn<VerifyCalls['restoreKeys']>().mockResolvedValue(null),
    },
    matrixSignOut: {
      risk: vi.fn<MatrixSignOutCalls['risk']>().mockResolvedValue(false),
      leave: vi.fn<MatrixSignOutCalls['leave']>().mockResolvedValue(true),
    },
    navigate: vi.fn(),
    page: EXAMPLE_PAGE,
    deviceClass: 'desktop',
    requestSync: vi.fn(),
    config: EXAMPLE_CONFIG,
    stores: inMemoryStores(),
    ...overrides,
  };
}
