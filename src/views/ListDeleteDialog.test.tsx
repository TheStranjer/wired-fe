/**
 * Tests for the delete question on its own: confirming deletes the list even
 * when the app has not read the account's lists.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ListDeleteDialog } from './ListDeleteDialog';
import type { List } from '../api/schemas/list';
import { AppStateProvider } from '../state/StateContext';
import { keyOf } from '../test/accountWindows';
import { listContext } from '../test/listCommands';
import { serveLists } from '../test/listServer';

const FRIENDS: List = { id: '7', title: 'Close Friends', replies_policy: null, exclusive: false };

describe(ListDeleteDialog, () => {
  it('deletes a list of an account whose lists were never read', async () => {
    const log = serveLists();
    render(
      <AppStateProvider initial={listContext().state}>
        <ListDeleteDialog ask={{ accountKey: keyOf(1), list: FRIENDS }} />
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(log).toStrictEqual(['DELETE /api/v1/lists/7']);
    });
  });
});
