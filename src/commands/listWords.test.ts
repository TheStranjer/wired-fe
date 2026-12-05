/**
 * Tests for completion after `/list`: subcommands and titles, titles of
 * several words, the account `/as` names, and which lines it leaves alone.
 */
import { describe, expect, it } from 'vitest';

import { listLineAccount, listProvider } from './listWords';
import { parseViewSpec } from './viewSpec';
import { appReducer } from '../state/reducer';
import { BOB, LAIN, keyOf, signedIn } from '../test/accountWindows';
import { KEPT_LISTS } from '../test/listServer';

const STATE = appReducer(signedIn([LAIN, BOB]).state, {
  type: 'lists',
  accountKey: keyOf(1),
  lists: KEPT_LISTS,
});

/** What completes the last word of {@link line}. */
function offered(line: string): readonly string[] {
  const start = line.lastIndexOf(' ') + 1;
  return listProvider(STATE).candidates(line.slice(start), line.slice(0, start));
}

describe(listProvider, () => {
  it('offers subcommands and titles first, then titles after a subcommand', () => {
    expect(offered('/list ')).toStrictEqual(
      [...['add', 'Close Friends', 'delete', 'new', 'open', 'remove', 'rename', 'Work']].toSorted(
        (a, b) => a.localeCompare(b),
      ),
    );
    expect(offered('/list w')).toStrictEqual(['Work']);
    expect(offered('/list re')).toStrictEqual(['remove', 'rename']);
    expect(offered('/list open cl')).toStrictEqual(['Close Friends']);
  });

  it('completes the rest of a title of several words', () => {
    expect(offered('/list Close F')).toStrictEqual(['Friends']);
    expect(offered('/list add Close F')).toStrictEqual(['Friends']);
  });

  it('offers nothing for a new title, another line or an account with no lists read', () => {
    expect(offered('/list new W')).toStrictEqual([]);
    expect(offered('/as bob /list W')).toStrictEqual([]);
    expect(offered('/as nobody /list W')).toStrictEqual([]);
    expect(listProvider(STATE).candidates('w')).toStrictEqual([]);
  });

  it('accepts argument words of a /list line only', () => {
    const { accepts } = listProvider(STATE);

    expect(accepts('w', false, '/list w')).toBe(true);
    expect(accepts('@b', false, '/list add Work @b')).toBe(false);
    expect(accepts('/list', true, '/list')).toBe(false);
    expect(accepts('w', false, '/win w')).toBe(false);
    expect(accepts('w', false)).toBe(false);
  });
});

describe(listLineAccount, () => {
  it('is the active account, the one /as names, or none', () => {
    expect(listLineAccount(STATE, '/list ')).toBe(keyOf(1));
    expect(listLineAccount(STATE, '/as bob /list x')).toBe(keyOf(2));
    expect(listLineAccount(STATE, '/as nobody /list x')).toBeNull();
    expect(listLineAccount(STATE, '/lists ')).toBeNull();
  });
});

describe('the view words of lists', () => {
  it('open a list or the lists window', () => {
    expect(parseViewSpec('list Close Friends')).toStrictEqual({
      ok: true,
      value: { type: 'open', command: 'list', args: 'open Close Friends' },
    });
    expect(parseViewSpec('lists')).toStrictEqual({
      ok: true,
      value: { type: 'open', command: 'lists', args: '' },
    });
  });
});
