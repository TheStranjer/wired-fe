/**
 * Tests for the pending media while a Matrix room window is focused (WFE-388):
 * a chosen or dropped file is held as it is, uploaded to nothing (no request
 * is made: an unhandled one would fail the test), counts as pending by its
 * key, and prints no upload lines, because the post uploads it to the room's
 * homeserver.
 */
import { act, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { type Attachments, useAttachments } from './useAttachments';
import type { AppState } from '../state/appState';
import { COMMAND_LINE_MEDIA, composerMediaOf } from '../state/composerMedia';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { choose, fileInput, lines, picture } from '../test/attachmentHarness';
import { roomDesk, roomSync } from '../test/roomWindow';

/** The hook and the state behind it, as the last render handed them over. */
type Snapshot = { readonly attachments: Attachments; readonly state: AppState };

/** Mounts the hook over a focused room window; `current` is the last render's snapshot. */
function mount(): { container: HTMLElement; current: () => Snapshot } {
  let captured: Snapshot | null = null;
  function Harness(): JSX.Element {
    const attachments = useAttachments();
    const state = useAppState();
    useEffect(() => {
      captured = { attachments, state };
    });
    return (
      <>
        {attachments.input}
        <span>{`pending:${String(attachments.pending.length)}`}</span>
      </>
    );
  }
  const { container } = render(
    <AppStateProvider initial={roomDesk(roomSync({}))}>
      <Harness />
    </AppStateProvider>,
  );
  return {
    container,
    current: () => {
      if (captured === null) {
        throw new Error('the harness never rendered');
      }
      return captured;
    },
  };
}

describe('the pending media of a room window', () => {
  it('holds a chosen file itself, with no upload and no printed line', async () => {
    const mounted = mount();
    const file = picture('pixel.png');

    choose(fileInput(mounted.container), [file]);

    const pending = await screen.findByText('pending:1');
    const held = composerMediaOf(mounted.current().state, COMMAND_LINE_MEDIA);

    expect(pending).toBeInTheDocument();
    expect(held).toMatchObject([{ name: 'pixel.png', status: 'ready', mediaId: null, file }]);
    expect(lines(mounted.current().state)).toStrictEqual([]);
    expect(mounted.current().attachments.pending).toStrictEqual([held[0]?.key]);
  });

  it('holds a dropped file the same way', async () => {
    const mounted = mount();

    act(() => {
      mounted.current().attachments.add(picture('dropped.png'));
    });

    const pending = await screen.findByText('pending:1');

    expect(pending).toBeInTheDocument();
  });
});
