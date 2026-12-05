/**
 * The whois block's Edit profile button: only on the viewer's own profile, it
 * opens that account's editor; and a profile saved since the fetch shows.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import wired from '../../api/fixtures/profile/wired.json';
import { AccountSchema } from '../../api/schemas/account';
import type { AppAction } from '../../state/reducer';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { EDIT_ORIGIN, EDITOR, EDITOR_WINDOW, editorState } from '../../test/editProfile';
import { server } from '../../test/server';
import { windowId } from '../../windows/model';

/** The titles of the open windows. */
function Titles(): JSX.Element {
  const { windows } = useAppState();
  return <output aria-label="titles">{windows.windows.map((win) => win.title).join('|')}</output>;
}

/** Show the profile of account {@link target} as lain sees it. */
function show(target: string, more: readonly AppAction[] = []): void {
  const ref = { kind: 'profile', accountKey: EDITOR.key, target } as const;
  server.use(
    http.get(`${EDIT_ORIGIN}/api/v1/accounts/${target}`, () => HttpResponse.json(wired)),
    http.get(`${EDIT_ORIGIN}/api/v1/accounts/relationships`, () => HttpResponse.json([])),
    http.get(`${EDIT_ORIGIN}/api/v1/accounts/${target}/statuses`, () => HttpResponse.json([])),
  );
  const state = editorState([
    { type: 'windows', action: { type: 'close', id: EDITOR_WINDOW } },
    { type: 'windows', action: { type: 'open', ref, title: '@someone' } },
    ...more,
  ]);
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={state}>
      <Component windowId={windowId(ref)} />
      <Titles />
    </AppStateProvider>,
  );
}

describe('the Edit profile button', () => {
  it('opens the editor from your own profile', async () => {
    show('1');

    const edit = await screen.findByRole('button', { name: 'Edit profile' });

    expect(screen.getByLabelText('titles')).not.toHaveTextContent('edit profile');

    fireEvent.click(edit);

    expect(screen.getByLabelText('titles')).toHaveTextContent('edit profile · @lain@wired.example');
  });

  it('is not on anyone else’s profile', async () => {
    show('9');

    await screen.findByText('Lain (@lain@wired.example)');

    expect(screen.queryByRole('button', { name: 'Edit profile' })).not.toBeInTheDocument();
  });

  it('shows the name saved since the profile was fetched', async () => {
    const account = v.parse(AccountSchema, { ...wired, display_name: 'Iwakura' });
    show('1', [{ type: 'accountUpdated', account }]);

    const heading = await screen.findByText('Iwakura (@lain@wired.example)');

    expect(heading).toBeInTheDocument();
  });
});
