/**
 * Tests for the members of a list in the lists window: the accounts, adding
 * and removing them, the server's refusal for one not followed, and the way
 * back.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { keyOf } from '../../test/accountWindows';
import { listSession, renderListDesk } from '../../test/listDesk';
import { LIST_ORIGIN, refuseAdds, serveLists } from '../../test/listServer';
import { server } from '../../test/server';
import { LineRunnerProvider } from '../../views/LineRunnerContext';
import { type WindowRef, windowId } from '../../windows/model';

const REF: WindowRef = { kind: 'lists', accountKey: keyOf(1), target: null };
const MEMBERS = `${LIST_ORIGIN}/api/v1/lists/7/accounts`;

let log: string[] = [];

/** Waits until {@link count} changes have reached the server. */
async function sent(count: number): Promise<void> {
  await waitFor(() => {
    expect(log).toHaveLength(count);
  });
}

/** The button named {@link name}, once it is there. */
async function press(name: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name }));
}

/** Draws the lists window and goes to the members of the first list. */
async function openMembers(): Promise<void> {
  const state = listSession({
    type: 'windows',
    action: { type: 'open', ref: REF, title: 'lists' },
  });
  renderListDesk(state, ({ run }) => (
    <LineRunnerProvider runner={run}>
      <windowKind.Component windowId={windowId(REF)} />
    </LineRunnerProvider>
  ));
  await press('Members of Close Friends');
}

/** Types {@link handle} into the add field and sends it. */
async function add(handle: string): Promise<void> {
  const field = screen.getByRole('textbox', { name: 'Add an @handle' });
  fireEvent.change(field, { target: { value: handle } });
  await press('Add');
}

describe('the members of a list', () => {
  beforeEach(() => {
    log = serveLists();
  });

  it('shows them, adds with or without the @, removes, and goes back', async () => {
    await openMembers();
    const bob = await screen.findByText('Bob @bob');

    expect(bob).toBeInTheDocument();

    await add('carol');
    await sent(1);
    await add('@carol@other.example');
    await sent(2);
    await press('Remove @bob');
    await sent(3);
    await press('Back to the lists');

    expect(log).toStrictEqual([
      'POST /api/v1/lists/7/accounts {"account_ids":["5"]}',
      'POST /api/v1/lists/7/accounts {"account_ids":["5"]}',
      'DELETE /api/v1/lists/7/accounts {"account_ids":["5"]}',
    ]);
    expect(screen.getByRole('list', { name: 'Lists' })).toBeInTheDocument();
  });

  it('shows the server’s refusal of an account not followed', async () => {
    refuseAdds();
    await openMembers();

    await add('@bob');

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('HTTP 422: You are not following them');
  });

  it('says nobody is in it', async () => {
    server.use(http.get(MEMBERS, () => HttpResponse.json([])));

    await openMembers();

    const note = await screen.findByText('Nobody is in this list');

    expect(note).toBeInTheDocument();
  });

  it('says why the members could not be read', async () => {
    server.use(http.get(MEMBERS, () => HttpResponse.json({ error: 'down' }, { status: 500 })));

    await openMembers();

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('HTTP 500: down');
  });

  it('drops a read that is left before it answers', async () => {
    await openMembers();
    await press('Back to the lists');
    await press('Members of Close Friends');
    const bob = await screen.findByText('Bob @bob');

    expect(bob).toBeInTheDocument();
  });
});
