/** Tests for the reason a redaction gives a redacted line (WFE-385). */
import { describe, expect, it } from 'vitest';

import { ME, messageEvent, roster } from './lineFixtures';
import { toLine } from './toLine';
import type { MatrixLine } from './types';
import { appendSync } from '../../state/matrixTimeline';
import { EMPTY_TIMELINE, type MatrixTimeline } from '../../state/matrixTimelineTypes';

const MEMBERS = roster({ [ME]: 'Lain' });

/** The line of the entry `id` of `timeline`. */
function lineIn(timeline: MatrixTimeline, id: string): MatrixLine | null | undefined {
  return [...timeline.byId.values()]
    .filter((entry) => entry.id === id)
    .map((entry) => toLine(entry, MEMBERS, ME))
    .at(0);
}

describe('the line of a redacted message', () => {
  it('keeps the reason a redaction gave on the redacted line', () => {
    const timeline = appendSync(EMPTY_TIMELINE, {
      events: [
        messageEvent('$a', { msgtype: 'm.text', body: 'x' }),
        { ...messageEvent('$r', { redacts: '$a', reason: 'spam' }), type: 'm.room.redaction' },
      ],
      limited: false,
      prevBatch: null,
    });

    expect(lineIn(timeline, '$a')).toMatchObject({ redacted: true, redactedReason: 'spam' });
  });

  it('has no reason when the redaction gave none, an empty one or one that is no text', () => {
    const redactedBy = (content: Record<string, unknown>): MatrixLine | null | undefined =>
      lineIn(
        appendSync(EMPTY_TIMELINE, {
          events: [
            messageEvent('$a', { msgtype: 'm.text', body: 'x' }),
            { ...messageEvent('$r', { redacts: '$a', ...content }), type: 'm.room.redaction' },
          ],
          limited: false,
          prevBatch: null,
        }),
        '$a',
      );

    expect(redactedBy({})).not.toHaveProperty('redactedReason');
    expect(redactedBy({ reason: '' })).not.toHaveProperty('redactedReason');
    expect(redactedBy({ reason: 7 })).not.toHaveProperty('redactedReason');
  });

  it('knows a message the server already redacted, with its reason', () => {
    const because = {
      event_id: '$r',
      type: 'm.room.redaction',
      sender: ME,
      origin_server_ts: 2,
      content: { reason: 'off topic' },
    };
    const event = {
      ...messageEvent('$a', {}),
      unsigned: { redacted_because: because },
    };
    const timeline = appendSync(EMPTY_TIMELINE, {
      events: [event],
      limited: false,
      prevBatch: null,
    });

    expect(lineIn(timeline, '$a')).toMatchObject({ redacted: true, redactedReason: 'off topic' });
  });
});
