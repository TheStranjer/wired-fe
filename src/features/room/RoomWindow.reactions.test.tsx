/**
 * Tests for the reactions of a room window (WFE-386): a message shows its
 * label and its counted reactions as chips, a click on a chip sends the
 * reader's reaction or redacts it, a refusal is printed into the window, and a
 * reaction that a redaction removed no longer shows.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import { AppStateProvider } from '../../state/StateContext';
import { homeserver, type Sent } from '../../test/roomCommand';
import {
  ME,
  ROOM_WINDOW,
  roomDesk,
  roomSync,
  stateEvent,
  textEvent,
  wireEvent,
} from '../../test/roomWindow';

const BOB = '@bob:wired.example';

/** The `m.reaction` event {@link id} of {@link sender} putting 👍 on `$1`. */
function thumbs(id: string, sender: string): Record<string, unknown> {
  const relation = { rel_type: 'm.annotation', event_id: '$1', key: '👍' };
  return { ...wireEvent(id, 'm.reaction', { 'm.relates_to': relation }), sender };
}

/** What {@link all} holds besides the read markers the open window sends of its own accord. */
function reactionCalls(all: readonly Sent[]): Sent[] {
  return all.filter((call) => !call.path.endsWith('/read_markers'));
}

/** Draws the room window of a desk whose room has {@link state} and {@link timeline}. */
function show(
  timeline: readonly Record<string, unknown>[],
  state: readonly Record<string, unknown>[] = [],
): void {
  render(
    <AppStateProvider initial={roomDesk(roomSync({ state, timeline }))}>
      <RoomWindow windowId={ROOM_WINDOW} />
    </AppStateProvider>,
  );
}

describe('reactions in the room window', () => {
  it('labels the message and shows its reactions as chips', () => {
    show([textEvent('$1', 'hello'), thumbs('$r1', BOB), thumbs('$r2', ME)]);

    expect(screen.getByText('[a0]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '👍, 2 reactions' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('shows no chip for a reaction that was redacted', () => {
    const redaction = wireEvent('$x', 'm.room.redaction', { redacts: '$r1' });

    show([textEvent('$1', 'hello'), thumbs('$r1', BOB), redaction]);

    expect(screen.queryByRole('group', { name: 'Reactions' })).toBeNull();
  });

  it('sends the reaction when a chip the reader has not pressed is clicked', async () => {
    const all = homeserver(200, { event_id: '$new' });
    show([textEvent('$1', 'hello'), thumbs('$r1', BOB)]);

    fireEvent.click(screen.getByRole('button', { name: '👍, 1 reaction' }));

    await vi.waitFor(() => {
      expect(reactionCalls(all)).toHaveLength(1);
    });

    const sent = reactionCalls(all);

    expect(sent[0]?.path).toMatch(/\/send\/m\.reaction\/wired-/u);
    expect(sent[0]?.body).toStrictEqual({
      'm.relates_to': { rel_type: 'm.annotation', event_id: '$1', key: '👍' },
    });
  });

  it('redacts the own reaction when its pressed chip is clicked', async () => {
    const all = homeserver(200, { event_id: '$x' });
    show([textEvent('$1', 'hello'), thumbs('$r1', ME)]);

    fireEvent.click(screen.getByRole('button', { name: '👍, 1 reaction' }));

    await vi.waitFor(() => {
      expect(reactionCalls(all)).toHaveLength(1);
    });

    const sent = reactionCalls(all);

    expect(sent[0]?.path).toMatch(/\/redact\/%24r1\/wired-/u);
  });

  it('prints the refusal of the server into the window', async () => {
    homeserver(403, { errcode: 'M_FORBIDDEN', error: 'No way' });
    show([textEvent('$1', 'hello'), thumbs('$r1', BOB)]);

    fireEvent.click(screen.getByRole('button', { name: '👍, 1 reaction' }));

    const printed = await screen.findByText(/No way/u);

    expect(printed).toBeInTheDocument();
  });

  it('refuses to react in an encrypted room and prints why', async () => {
    const all = homeserver();
    const encrypted = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });
    show([textEvent('$1', 'hello'), thumbs('$r1', BOB)], [encrypted]);

    fireEvent.click(screen.getByRole('button', { name: '👍, 1 reaction' }));

    const printed = await screen.findByText(/Encryption isn't ready/u);

    expect(printed).toBeInTheDocument();
    expect(reactionCalls(all)).toStrictEqual([]);
  });
});
