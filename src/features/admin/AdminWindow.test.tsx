/**
 * The admin window: the settings it reads, and that each change is saved at
 * once and shown as the server answered it.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AdminWindow } from './AdminWindow';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { AppStateProvider } from '../../state/StateContext';
import { ADMIN_WINDOW, adminState, serveAdmin, withSetting } from '../../test/adminDesk';

const PASSIVE = /^Passive/u;
const CRAWL = /^Crawl/u;

/** Draw the admin window of lain. */
function show(): void {
  render(
    <AppStateProvider initial={adminState(WIRED_CAPABILITIES)}>
      <AdminWindow windowId={ADMIN_WINDOW} />
    </AppStateProvider>,
  );
}

describe(AdminWindow, () => {
  it('says it is loading, then shows crawl chosen', async () => {
    serveAdmin();
    show();

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    await expect(screen.findByRole('radio', { name: CRAWL })).resolves.toBeChecked();
    expect(screen.getByRole('heading', { name: '> connected admin' })).toBeInTheDocument();
  });

  it('shows the three switches as the server has them', async () => {
    serveAdmin();
    show();

    await expect(screen.findByRole('checkbox', { name: 'Text embeddings' })).resolves.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Image embeddings' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Learned ranking' })).not.toBeChecked();
  });

  it('describes each switch', async () => {
    serveAdmin();
    show();

    const box = await screen.findByRole('checkbox', { name: 'Image embeddings' });

    expect(box).toHaveAccessibleDescription('Needs an image model on the server');
  });

  it('saves a chosen mode and shows the one read back', async () => {
    const posted = serveAdmin({ after: withSetting('mode', 'passive') });
    show();

    fireEvent.click(await screen.findByRole('radio', { name: PASSIVE }));
    await screen.findByRole('radio', { name: PASSIVE, checked: true });

    expect(screen.getByRole('radio', { name: CRAWL })).not.toBeChecked();
    expect(posted).toStrictEqual([
      {
        configs: [{ group: ':wired', key: ':connected', value: [{ tuple: [':mode', 'passive'] }] }],
      },
    ]);
  });

  it('saves a switch turned on', async () => {
    const posted = serveAdmin({ after: withSetting('image_embeddings', true) });
    show();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Image embeddings' }));
    await screen.findByRole('checkbox', { name: 'Image embeddings', checked: true });

    expect(posted).toStrictEqual([
      {
        configs: [
          { group: ':wired', key: ':connected', value: [{ tuple: [':image_embeddings', true] }] },
        ],
      },
    ]);
  });

  it('saves a switch turned off', async () => {
    const posted = serveAdmin({ after: withSetting('text_embeddings', false) });
    show();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Text embeddings' }));
    await screen.findByRole('checkbox', { name: 'Text embeddings', checked: false });

    expect(posted).toHaveLength(1);
  });
});
