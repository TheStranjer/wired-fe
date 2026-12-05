/**
 * Tests for `/drafts` (WFE-465): the definition, the window it opens,
 * `/as <account> /drafts`, and `/compose` marking a moved-in line.
 */
import { describe, expect, it, vi } from 'vitest';

import { command as as } from './as';
import { command as compose } from './compose';
import { command } from './drafts';
import { createAccountStore } from '../../accounts/accountStore';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { createStore } from '../../storage/store';
import { fakeCommandContext } from '../../test/commandContext';
import { memoryBackend } from '../../test/memoryBackend';
import { LAIN } from '../../test/splitDesk';
import { loadDefinitions } from '../definitions';
import { buildRegistry } from '../registry';
import type { CommandContext, Registry } from '../types';

const OPENS = {
  type: 'open',
  ref: { kind: 'drafts', accountKey: LAIN.key, target: null },
  title: 'drafts',
};

/** A context signed in as lain, over {@link extra}. */
function signedIn(extra: Partial<CommandContext> = {}): CommandContext {
  const state = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [LAIN],
    activeKey: LAIN.key,
  });
  return fakeCommandContext({ state, windows: state.windows, ...extra });
}

/** The shipped registry. */
function shipped(): Registry {
  const definitions = loadDefinitions();
  const registry = definitions.ok ? buildRegistry(definitions.value) : definitions;
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  return registry.value;
}

/** Lain's account in a store of its own. */
function storesWithLain(context: CommandContext): CommandContext['stores'] {
  const accounts = createAccountStore(createStore('accounts', memoryBackend()));
  accounts.add(LAIN);
  return { ...context.stores, accounts };
}

describe('/drafts', () => {
  it('declares its name, usage and summary', () => {
    expect(command.name).toBe('drafts');
    expect(command.usage).toBe('/drafts');
    expect(command.summary).toBe('List your unsent drafts');
  });

  it('opens the active account’s drafts window', async () => {
    const context = signedIn();

    await command.run('', context);

    expect(context.dispatchWindows).toHaveBeenCalledWith(OPENS);
  });

  it('opens another account’s through /as', async () => {
    const base = signedIn({ registry: shipped() });
    const state = { ...base.state, activeAccountKey: null };
    const context = { ...base, state, stores: storesWithLain(base) };

    await as.run(`${LAIN.handle} /drafts`, context);

    expect(context.dispatchWindows).toHaveBeenCalledWith(OPENS);
  });

  it('refuses /as where there is no /drafts', async () => {
    const base = signedIn();
    const context = { ...base, stores: storesWithLain(base) };

    const outcome = await as.run(`${LAIN.handle} /drafts`, context);

    expect(outcome).toMatchObject({ ok: false });
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('has /compose mark a moved-in line as the reader’s own', async () => {
    const dispatch = vi.fn<CommandContext['dispatch']>();

    await compose.run('', signedIn({ dispatch, line: 'half typed' }));

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'composerEdit', patch: { moved: true } }),
    );
  });
});
