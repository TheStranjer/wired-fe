/** Tests for a listen line following the `listenSources` setting (decision 23). */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LineView } from './LineView';
import { initialAppState } from '../state/appState';
import { DEFAULT_SETTINGS } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';
import { listen } from '../test/listens';

/** The text of a Spotify listen's line while `listenSources` is as given. */
function drawn(listenSources: boolean): string {
  const state = initialAppState({ ...DEFAULT_SETTINGS, listenSources });
  const { container } = render(
    <AppStateProvider initial={state}>
      <LineView
        line={{ kind: 'listen', key: 'listen:1', scrobble: listen('1', { source: 'Spotify' }) }}
        windowId="listens"
      />
    </AppStateProvider>,
  );
  return container.textContent;
}

describe('a listen line', () => {
  it('names the app it was played in while the setting is on', () => {
    expect(drawn(true)).toContain('· via Spotify ·');
  });

  it('names no app while the setting is off', () => {
    expect(drawn(false)).not.toContain('Spotify');
  });
});
