/** Tests which lines of a room window can be named by a label. */
import { describe, expect, it } from 'vitest';

import { labelableIds } from './useRoomLabels';
import type { MatrixStateLine } from '../../matrix/lines/stateTypes';
import type { MatrixLine } from '../../matrix/lines/types';

/** A confirmed text line {@link eventId}, changed by {@link change}. */
function line(eventId: string, change: Partial<MatrixLine> = {}): MatrixLine {
  return {
    eventId,
    variant: 'text',
    sender: { userId: '@bob:wired.example', name: 'Bob' },
    ts: 1,
    isOwn: false,
    pending: false,
    failed: false,
    redacted: false,
    edited: false,
    text: 'hi',
    unsafeHtml: null,
    replyTo: null,
    ...change,
  };
}

const STATE: MatrixStateLine = {
  kind: 'state',
  eventId: '$state',
  sender: { userId: '@bob:wired.example', name: 'Bob' },
  ts: 1,
  text: '* Bob set the topic',
  membershipChange: null,
  replacementRoomId: null,
};

describe(labelableIds, () => {
  it('names only confirmed, live messages', () => {
    const ids = labelableIds([
      line('$a'),
      line('$pending', { pending: true }),
      line('$failed', { failed: true }),
      line('$gone', { redacted: true }),
      STATE,
      line('$b'),
    ]);

    expect(ids).toStrictEqual(['$a', '$b']);
  });

  it('names nothing while the room has not loaded', () => {
    expect(labelableIds(null)).toStrictEqual([]);
  });
});
