/** Tests for folding a run of membership lines into one summary. */
import { describe, expect, it } from 'vitest';

import { collapseMembership } from './collapseState';
import { ME, roster, stateEvent } from './lineFixtures';
import type { MatrixStateLine } from './stateTypes';
import { toStateLine } from './toStateLine';

const MEMBERS = roster({ [ME]: 'Lain' });

type Kind = 'invite' | 'join' | 'leave';

/** The line of user `n` doing `kind`: a join, a leave from a join, or an invite (which is neither). */
function member(n: number, kind: Kind): MatrixStateLine {
  const user = `@u${String(n)}:x`;
  const prev = kind === 'leave' ? { membership: 'join' } : undefined;
  const event = {
    ...stateEvent('m.room.member', { membership: kind }, { stateKey: user, sender: user }),
    event_id: `$${String(n)}`,
    origin_server_ts: n,
  };
  const line = toStateLine(event, prev, MEMBERS);
  if (line === null) {
    throw new Error('the member event made no line');
  }
  return line;
}

/** The lines of {@link kinds}, users numbered from 1. */
function lines(...kinds: readonly Kind[]): MatrixStateLine[] {
  return kinds.map((kind, index) => member(index + 1, kind));
}

describe(collapseMembership, () => {
  it('leaves a short run alone', () => {
    const run = lines('join', 'join', 'leave', 'join');

    expect(collapseMembership(run)).toStrictEqual(run);
  });

  it('folds five joins and leaves into "N joined, M left", keeping the lines', () => {
    const run = lines('join', 'join', 'leave', 'join', 'leave');

    expect(collapseMembership(run)).toStrictEqual([
      { kind: 'summary', eventId: '$1', ts: 1, text: '* 3 joined, 2 left', lines: run },
    ]);
  });

  it('ends a run at a line that is neither a join nor a leave', () => {
    const run = lines('join', 'join', 'join', 'join', 'join', 'invite', 'join', 'join');
    const folded = collapseMembership(run);

    expect(folded.map((line) => line.text)).toStrictEqual([
      '* 5 joined, 0 left',
      run[5]?.text,
      run[6]?.text,
      run[7]?.text,
    ]);
  });

  it('folds two long runs separately', () => {
    const run = lines(
      ...(['join', 'join', 'join', 'join', 'join', 'invite'] as const),
      ...(['leave', 'leave', 'leave', 'leave', 'leave'] as const),
    );

    expect(collapseMembership(run).map((line) => line.kind)).toStrictEqual([
      'summary',
      'state',
      'summary',
    ]);
  });

  it('copes with an empty list and with a line that is not a change first', () => {
    const run = lines('invite', 'join');

    expect(collapseMembership([])).toStrictEqual([]);
    expect(collapseMembership(run)).toStrictEqual(run);
  });
});
