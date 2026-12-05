/** Tests for Enter on a collapsed filtered post (decision 15). */
import { describe, expect, it } from 'vitest';

import { revealDecision } from './enterReveals';
import type { AppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { FILTER_HOME_ID, filterDesk, filterV1 } from '../test/filterDesk';
import { status } from '../test/fixtures';

const MUTED = status('m', { content: 'lain' });

/** Navigation mode with `key` selected on a home window holding the filtered post. */
function navigating(key: string | null): AppState {
  const state = filterDesk({ statuses: [MUTED], filters: [filterV1('lain')] });
  const selected = appReducer(state, { type: 'select', windowId: FILTER_HOME_ID, key });
  return { ...selected, mode: 'navigation' };
}

describe(revealDecision, () => {
  it('runs /show for Enter on a collapsed post', () => {
    expect(revealDecision(navigating('post:m'), null, 'Enter')).toStrictEqual({
      kind: 'run',
      line: '/show',
    });
  });

  it('leaves every other press alone', () => {
    const state = navigating('post:m');
    const opened = appReducer(state, { type: 'toggleFiltered', key: MUTED.uri });

    expect(revealDecision(state, null, 'j')).toBeNull();
    expect(revealDecision(state, 'w', 'Enter')).toBeNull();
    expect(revealDecision({ ...state, mode: 'insert' }, null, 'Enter')).toBeNull();
    expect(revealDecision(navigating(null), null, 'Enter')).toBeNull();
    expect(revealDecision(opened, null, 'Enter')).toBeNull();
  });
});
