/**
 * Tests for the "To: …" line of a reply composer (WFE-478): it names the first
 * two addressed accts and counts the rest, says nobody when none is addressed
 * and "(in the text)" where the server takes no list, is left out where there
 * is nothing to choose from, runs `/recipients` when clicked and raises the
 * command's refusal as an alert.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LAIN } from './composerSession';
import {
  DIALOG,
  addressing,
  answering,
  renderReply,
  replying,
  seen,
  withoutRecipients,
} from './recipientsHarness';
import { status } from '../../test/fixtures';
import { postNaming } from '../../test/replyRecipients';

/** The "To:" line, named {@link name}. */
function line(name: RegExp | string): HTMLElement {
  return screen.getByRole('button', { name });
}

describe('the "To:" line', () => {
  it('names the one recipient', () => {
    renderReply(replying(postNaming(0)));

    expect(line('To: @nine@pleroma.example')).toBeVisible();
  });

  it('names two recipients', () => {
    renderReply(replying(postNaming(1)));

    expect(line('To: @nine@pleroma.example @a@wired.example')).toBeVisible();
  });

  it('names the first two of five and counts the rest', () => {
    renderReply(replying(postNaming(4)));

    expect(line('To: @nine@pleroma.example @a@wired.example and 3 more')).toBeVisible();
  });

  it('says nobody but the thread when none is addressed', () => {
    renderReply(addressing(replying(postNaming(2)), []));

    expect(line('To: nobody but the thread')).toBeVisible();
  });

  it('says the recipients are in the text where the server lists none', () => {
    renderReply(replying(postNaming(2), false));

    expect(line('To: (in the text)')).toBeVisible();
  });

  it('is left out where the reply has nobody to choose from and the server lists them', () => {
    const own = status('7', { account: { ...status('x').account, acct: LAIN.handle } });

    renderReply(replying(own));

    expect(screen.queryByRole('button', { name: /^To:/u })).toBeNull();
  });

  it('is left out of a reply saved without recipients, where the server lists them', () => {
    renderReply(withoutRecipients(replying(postNaming(1))));

    expect(screen.queryByRole('button', { name: /^To:/u })).toBeNull();
  });

  it('says the recipients are in the text of a reply saved without any', () => {
    renderReply(withoutRecipients(replying(postNaming(1), false)));

    expect(line('To: (in the text)')).toBeVisible();
  });

  it('runs /recipients when clicked', async () => {
    const runner = answering({ ok: true });
    renderReply(replying(postNaming(1)), runner);

    fireEvent.click(line(/^To: /u));

    await waitFor(() => {
      expect(runner).toHaveBeenCalledWith(['/recipients']);
    });

    expect(seen().alerts).toStrictEqual([]);
  });

  it('raises the refusal of the command as an alert', async () => {
    const message = 'This server can only address a reply through the @mentions in its text';
    renderReply(replying(postNaming(1), false), answering({ ok: false, message }));

    fireEvent.click(line('To: (in the text)'));

    await waitFor(() => {
      expect(seen().alerts).toStrictEqual([message]);
    });

    expect(screen.queryByRole('dialog', DIALOG)).toBeNull();
  });
});
