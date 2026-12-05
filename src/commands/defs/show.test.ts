/** Tests for `/show` (decisions 6 and 15): opening a filtered post by label or selection. */
import { describe, expect, it } from 'vitest';

import { command } from './show';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { fakeCommandContext } from '../../test/commandContext';
import { FILTER_HOME_ID, filterDesk, filterV1 } from '../../test/filterDesk';
import { status } from '../../test/fixtures';
import type { CommandContext } from '../types';

const MUTED = status('m', { content: 'lain' });
const PLAIN = status('q', { content: 'quiet' });

/** The home window with a plain post `a0` and a filtered one `a1`. */
function desk(): AppState {
  return filterDesk({ statuses: [MUTED, PLAIN], filters: [filterV1('lain')] });
}

/** A context over `state`. */
function over(state: AppState): CommandContext {
  return fakeCommandContext({ state, windows: state.windows });
}

describe('/show', () => {
  it('toggles the post a label names', async () => {
    const context = over(desk());

    await expect(command.run(' a1 ', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'toggleFiltered',
      key: MUTED.uri,
    });
  });

  it('toggles the selected post without a label', async () => {
    const context = over(
      appReducer(desk(), { type: 'select', windowId: FILTER_HOME_ID, key: 'post:m' }),
    );

    await command.run('', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'toggleFiltered',
      key: MUTED.uri,
    });
  });

  it.each([
    ['', 'Select a post'],
    ['z9', 'z9'],
    ['a0', 'That post is not filtered'],
  ])('refuses "%s"', async (args, words) => {
    const context = over(desk());

    const outcome = await command.run(args, context);

    expect(outcome).toHaveProperty('message', expect.stringContaining(words));
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('describes itself and binds navigation s', () => {
    expect(command.usage).toBe('/show [<label>]');
    expect(command.summary).toBe('Open or close a filtered post');
    expect(command.bindings).toStrictEqual([{ mode: 'navigation', chord: 's', args: '' }]);
  });
});
