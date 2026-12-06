/**
 * Tests for the list of recipients of a reply composer (WFE-478): a checkbox
 * per recipient named by its acct and ticked where the reply is addressed to
 * it; clicking or Enter toggles one, the author included; Escape or `done`
 * closes the box and focus goes back to the line; a window that goes away
 * takes its open list with it; and a reply sent after an untick leaves that
 * acct out of `to`.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { WIRED } from './composerSession';
import {
  DIALOG,
  TAKE_AWAY,
  addressing,
  openList,
  renderReply,
  replying,
  seen,
} from './recipientsHarness';
import { status } from '../../test/fixtures';
import { postNaming } from '../../test/replyRecipients';
import { server } from '../../test/server';

describe('the list of recipients', () => {
  it('lists every recipient as a ticked checkbox named by its acct, focusing the first', () => {
    renderReply(replying(postNaming(1)));

    openList();

    expect(screen.getByRole('dialog', DIALOG)).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'nine@pleroma.example' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'a@wired.example' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'nine@pleroma.example' })).toHaveFocus();
  });

  it('shows an acct left out as unticked', () => {
    renderReply(addressing(replying(postNaming(1)), ['a@wired.example']));

    openList();

    expect(screen.getByRole('checkbox', { name: 'nine@pleroma.example' })).not.toBeChecked();
  });

  it('leaves an acct out when its box is clicked, the author too, and puts it back', () => {
    renderReply(replying(postNaming(1)));
    openList();

    fireEvent.click(screen.getByRole('checkbox', { name: 'nine@pleroma.example' }));

    expect(seen().addressed).toStrictEqual(['a@wired.example']);
    expect(screen.getByRole('checkbox', { name: 'nine@pleroma.example' })).not.toBeChecked();

    fireEvent.click(screen.getByRole('checkbox', { name: 'nine@pleroma.example' }));

    expect(seen().addressed).toStrictEqual(['nine@pleroma.example', 'a@wired.example']);
  });

  it('toggles with Enter, and leaves other keys alone', () => {
    renderReply(replying(postNaming(1)));
    openList();
    const box = screen.getByRole('checkbox', { name: 'a@wired.example' });

    fireEvent.keyDown(box, { key: 'x' });

    expect(seen().addressed).toStrictEqual(['nine@pleroma.example', 'a@wired.example']);

    fireEvent.keyDown(box, { key: 'Enter' });

    expect(seen().addressed).toStrictEqual(['nine@pleroma.example']);
  });

  it('closes with Escape and gives focus back to the line', () => {
    renderReply(replying(postNaming(1)));
    screen.getByRole('button', { name: /^To: / }).focus();
    openList();

    fireEvent.keyDown(screen.getByRole('checkbox', { name: 'a@wired.example' }), {
      key: 'Escape',
    });

    expect(screen.queryByRole('dialog', DIALOG)).toBeNull();
    expect(seen().open).toBeNull();
    expect(screen.getByRole('button', { name: /^To: / })).toHaveFocus();
  });

  it('closes with its done button', () => {
    renderReply(replying(postNaming(1)));
    openList();

    fireEvent.click(screen.getByRole('button', { name: '[ done ]' }));

    expect(screen.queryByRole('dialog', DIALOG)).toBeNull();
  });

  it('is closed in the state when its window goes away', () => {
    renderReply(replying(postNaming(1)));
    openList();

    expect(seen().open).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: TAKE_AWAY }));

    expect(seen().open).toBeNull();
  });

  it('is not shown for a draft without recipients', () => {
    const state = replying(postNaming(1), false);

    renderReply({ ...state, recipientList: state.windows.activeId });

    expect(screen.queryByRole('dialog', DIALOG)).toBeNull();
  });
});

describe('sending after an untick', () => {
  it('leaves the acct out of `to`', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(`${WIRED}/api/v1/statuses`, async ({ request }) => {
        bodies.push(await request.json());

        return HttpResponse.json(status('9'));
      }),
    );
    renderReply(replying(postNaming(1)));
    openList();
    fireEvent.click(screen.getByRole('checkbox', { name: 'nine@pleroma.example' }));
    fireEvent.click(screen.getByRole('button', { name: '[ done ]' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Post text' }), {
      target: { value: 'hi' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'send' }));

    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });

    expect(bodies[0]).toMatchObject({ status: 'hi', to: ['a@wired.example'], in_reply_to_id: '7' });
  });
});
