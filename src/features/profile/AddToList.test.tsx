/**
 * Tests for the profile's "Add to list…" menu: offered only for an account the
 * viewer follows, in a window with a viewer, ticked for the lists that hold
 * it, and adding or removing as a list is chosen.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { ProfileLists } from './AddToList';
import { windowKind } from './windowKind';
import { AppStateProvider } from '../../state/StateContext';
import { keyOf } from '../../test/accountWindows';
import { listSession, renderListDesk } from '../../test/listDesk';
import { LIST_ORIGIN, MEMBER, refuseAdds, serveLists } from '../../test/listServer';
import { server } from '../../test/server';
import type { WhoisData } from '../../ui/WhoisBlock';
import { LineRunnerProvider } from '../../views/LineRunnerContext';
import { type WindowRef, windowId } from '../../windows/model';

const REF: WindowRef = { kind: 'profile', accountKey: keyOf(1), target: '5' };

/** Whois data of an account the viewer follows. */
const FOLLOWED: WhoisData = {
  displayName: 'Bob',
  handle: 'bob@wired.example',
  bioHtml: '',
  fields: [],
  counts: { posts: 0, following: 0, followers: 0 },
  joined: new Date('2026-01-01T00:00:00Z'),
  relationships: { following: true, followedBy: false, blocked: false, muted: false },
};

let log: string[] = [];

/** Draws bob's profile window, followed or not. */
function renderProfile(following = true): void {
  server.use(
    http.get(`${LIST_ORIGIN}/api/v1/accounts/5`, () => HttpResponse.json(MEMBER)),
    http.get(`${LIST_ORIGIN}/api/v1/accounts/relationships`, () =>
      HttpResponse.json([{ id: '5', following }]),
    ),
    http.get(`${LIST_ORIGIN}/api/v1/accounts/5/statuses`, () => HttpResponse.json([])),
  );
  const state = listSession({
    type: 'windows',
    action: { type: 'open', ref: REF, title: '@bob' },
  });
  renderListDesk(state, ({ run }) => (
    <LineRunnerProvider runner={run}>
      <windowKind.Component windowId={windowId(REF)} />
    </LineRunnerProvider>
  ));
}

/** Opens the menu once the profile offers it. */
async function openMenu(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Add to list…' }));
}

/** The menu's row for the list {@link name}, once it is there. */
async function listRow(name: string): Promise<HTMLElement> {
  return await screen.findByRole('menuitemcheckbox', { name });
}

describe('the profile’s list menu', () => {
  beforeEach(() => {
    log = serveLists();
  });

  it('ticks the lists holding the account, and adds and removes', async () => {
    renderProfile();
    await openMenu();

    expect(screen.getByRole('menuitem', { name: 'Loading…' })).toBeInTheDocument();

    const friends = await listRow('Close Friends');
    const work = await listRow('Work');

    expect(friends).toHaveAttribute('aria-checked', 'true');
    expect(work).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(work);
    await waitFor(() => {
      expect(log).toHaveLength(1);
    });
    await openMenu();
    fireEvent.click(await listRow('Close Friends'));

    await waitFor(() => {
      expect(log).toStrictEqual([
        'POST /api/v1/lists/8/accounts {"account_ids":["5"]}',
        'DELETE /api/v1/lists/7/accounts {"account_ids":["5"]}',
      ]);
    });
  });

  it('prints a refusal into the window', async () => {
    refuseAdds();
    renderProfile();
    await openMenu();

    fireEvent.click(await listRow('Work'));

    await waitFor(() => {
      expect(screen.getByRole('status', { name: 'printed' })).toHaveTextContent(
        'HTTP 422: You are not following them',
      );
    });
  });

  it('says there are no lists', async () => {
    server.use(http.get(`${LIST_ORIGIN}/api/v1/lists`, () => HttpResponse.json([])));
    renderProfile();
    await openMenu();

    const note = await screen.findByRole('menuitem', { name: 'No lists yet' });

    expect(note).toBeInTheDocument();
  });

  it('says why the memberships could not be read', async () => {
    server.use(
      http.get(`${LIST_ORIGIN}/api/v1/accounts/5/lists`, () =>
        HttpResponse.json({ error: 'down' }, { status: 500 }),
      ),
    );
    renderProfile();
    await openMenu();

    const note = await screen.findByRole('menuitem', { name: 'HTTP 500: down' });

    expect(note).toBeInTheDocument();
  });

  it('is not offered in a window with no viewer', () => {
    render(
      <AppStateProvider initial={listSession()}>
        <ProfileLists whois={FOLLOWED} windowId="gone" />
      </AppStateProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Add to list…' })).not.toBeInTheDocument();
  });

  it('is not offered for an account the viewer does not follow', async () => {
    renderProfile(false);

    await screen.findByText(/^Bob \(@bob/u);

    expect(screen.queryByRole('button', { name: 'Add to list…' })).not.toBeInTheDocument();
  });
});
