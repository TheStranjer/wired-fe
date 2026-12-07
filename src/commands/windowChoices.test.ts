/**
 * Tests for the argument choices of `/win`, `/resize`, `/tab`, `/select`,
 * `/jump` and `/place` (WFE-487): each takes its words first, each described,
 * and offers nothing once an argument stands in the way or for a second one.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as jump } from './defs/jump';
import { command as place } from './defs/place';
import { command as resize } from './defs/resize';
import { command as select } from './defs/select';
import { command as tab } from './defs/tab';
import { command as win } from './defs/win';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';
import { describedRow } from '../test/describedRow';

/** The provider over the real commands of this file. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([jump, place, resize, select, tab, win]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

/** The one-line description of {@link word} after {@link line}. */
function describe1(word: string, line: string): string {
  return describedRow(PROVIDER, word, line).description;
}

describe('/win choices', () => {
  it('offers the forms first, and nothing after them', () => {
    expect(candidates('/win ')).toStrictEqual(['list', 'move', 'next', 'prev']);
    expect(candidates('/w m')).toStrictEqual(['move']);
    expect(candidates('/window move ')).toStrictEqual([]);
  });

  it('describes each form', () => {
    expect(describe1('list', '/win ')).toBe('Print every window, numbered');
    expect(describe1('move', '/win ')).toBe('Move this window to another number');
    expect(describe1('next', '/win ')).toBe('Go to the next window');
    expect(describe1('prev', '/win ')).toBe('Go to the previous window');
    expect(describedRow(PROVIDER, 'move', '/win ').detail).toContain('/win move');
  });
});

describe('/resize choices', () => {
  it('offers the two edges first', () => {
    expect(candidates('/resize ')).toStrictEqual(['height', 'width']);
    expect(candidates('/resize w')).toStrictEqual(['width']);
    expect(candidates('/resize width ')).toStrictEqual([]);
  });

  it('describes each edge, with a detail', () => {
    expect(describe1('width', '/resize ')).toBe("Resize the pane's width");
    expect(describe1('height', '/resize ')).toBe("Resize the pane's height");
    expect(describedRow(PROVIDER, 'width', '/resize ').detail).toContain('/resize width');
    expect(describedRow(PROVIDER, 'height', '/resize ').detail).toContain('/resize height');
  });
});

describe('/tab choices', () => {
  it('offers the two steps first', () => {
    expect(candidates('/tab ')).toStrictEqual(['next', 'prev']);
    expect(candidates('/tab next ')).toStrictEqual([]);
  });

  it('describes each step', () => {
    expect(describe1('next', '/tab ')).toBe('Show the next tab');
    expect(describe1('prev', '/tab ')).toBe('Show the previous tab');
  });
});

describe('/select choices', () => {
  it('offers the moves first, and none for a label or a second word', () => {
    expect(candidates('/select ')).toStrictEqual(['first', 'last', 'next', 'none', 'prev']);
    expect(candidates('/sel n')).toStrictEqual(['next', 'none']);
    expect(candidates('/select a3 ')).toStrictEqual([]);
  });

  it('describes each move', () => {
    expect(describe1('first', '/select ')).toBe('Select the first line');
    expect(describe1('last', '/select ')).toBe('Select the last line');
    expect(describe1('next', '/select ')).toBe('Select the next line');
    expect(describe1('none', '/select ')).toBe('Clear the selection');
    expect(describe1('prev', '/select ')).toBe('Select the previous line');
  });
});

describe('/jump choices', () => {
  it('offers new first, and nothing after it', () => {
    expect(candidates('/jump ')).toStrictEqual(['new']);
    expect(candidates('/jump new ')).toStrictEqual([]);
  });

  it('describes new, with a detail', () => {
    expect(describe1('new', '/jump ')).toBe('Scroll to the first new post');
    expect(describedRow(PROVIDER, 'new', '/jump ').detail).toContain('/jump new');
  });
});

describe('/place choices', () => {
  it('offers go first, and nothing after it', () => {
    expect(candidates('/place ')).toStrictEqual(['go']);
    expect(candidates('/place go ')).toStrictEqual([]);
  });

  it('describes go, with a detail', () => {
    expect(describe1('go', '/place ')).toBe('Go straight to your reading place');
    expect(describedRow(PROVIDER, 'go', '/place ').detail).toContain('/place go');
  });
});
