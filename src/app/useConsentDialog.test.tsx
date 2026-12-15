/**
 * Tests for when the shell asks about Connected: only for the active account
 * that never chose and whose instance has the timeline, never over another
 * modal; saving closes it, a refusal keeps it, and `Later` puts it off.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { useConsentDialog } from './useConsentDialog';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import type { ConnectedConsentAction } from '../state/connectedConsent';
import type { AppAction } from '../state/reducer';
import { seeded } from '../test/appSessions';
import { accountOn, signedInOn } from '../test/backendSessions';
import { server } from '../test/server';

const WANDA = accountOn('https://wired.test', 'wanda');

/** Wanda active on a Wired, her consent {@link consent}; unknown when left out. */
function wanda(consent?: ConnectedConsentAction['consent']): readonly AppAction[] {
  const signedIn = signedInOn(WANDA, WIRED_CAPABILITIES);
  return consent === undefined
    ? signedIn
    : [...signedIn, { type: 'connectedConsent', accountKey: WANDA.key, consent }];
}

/** Renders what the hook hands back. */
function Host({ blocked }: { readonly blocked: boolean }) {
  return useConsentDialog(blocked);
}

/** Mounts the hook over a session moved along by {@link actions}. */
function mount(actions: readonly AppAction[], blocked = false) {
  return render(<Host blocked={blocked} />, { wrapper: seeded(actions) });
}

/** Answers the preferences PUT with `status`, keeping the bodies sent. */
function serve(status = 200): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.put(`${WANDA.origin}/api/v1/wired/timelines/connected/preferences`, async (info) => {
      bodies.push(await info.request.json());
      const body = status === 200 ? { consent: 'connected' } : { error: 'Consent is invalid' };
      return HttpResponse.json(body, { status });
    }),
  );
  return bodies;
}

/** Presses `Save`. */
function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
}

describe(useConsentDialog, () => {
  it('asks an account that never chose', () => {
    mount(wanda(null));

    expect(screen.getByRole('group', { name: 'Connected for @wanda' })).toBeInTheDocument();
  });

  it.each([
    ['unknown', wanda()],
    ['off', wanda('off')],
    ['learning', wanda('learning')],
    ['on an instance without Connected', signedInOn(WANDA, MASTODON_CAPABILITIES)],
    ['signed out', []],
  ])('asks nothing when the consent is %s', (_name, actions) => {
    mount(actions);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('waits while another modal is open', () => {
    mount(wanda(null), true);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('saves the choice and closes', async () => {
    const bodies = serve();
    mount(wanda(null));

    save();

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    expect(bodies).toStrictEqual([{ consent: 'connected' }]);
  });

  it('shows a refusal and stays, with the keyboard still inside', async () => {
    serve(422);
    mount(wanda(null));
    screen.getByRole('button', { name: 'Save' }).focus();

    save();

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/^Couldn't save your choice: .*Consent is invalid/u);
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'Connected' })).toHaveFocus();
  });

  it('stays away after Later', () => {
    const view = mount(wanda(null));

    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    view.rerender(<Host blocked={false} />);

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
