/**
 * What MusicBrainz fills in the scrobble window: the notes under the fields it
 * guessed, when they go away, and what the user typed staying as it was.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { ScrobbleWindow } from './ScrobbleWindow';
import brainz from '../../api/fixtures/trackLookup/musicbrainzRecording.json';
import split from '../../api/fixtures/trackLookup/youtubeSplit.json';
import { MUSIC_BRAINZ_GATE } from '../../api/trackLookup/musicbrainz';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { AppStateProvider } from '../../state/StateContext';
import { SCROBBLE_WINDOW, scrobbleState } from '../../test/scrobble';
import { answerServices } from '../../test/trackLookup';
import { field, lookUp, type } from '../../test/trackLookupFields';

const FILLED = 'Filled in from YouTube.';
const FROM_BRAINZ = 'Guessed from MusicBrainz — check it.';

/** Look a video up, after typing {@link album} when given, and wait for the fill. */
async function filled(album?: string): Promise<void> {
  answerServices(split, brainz);
  render(
    <AppStateProvider initial={scrobbleState(WIRED_CAPABILITIES)}>
      <ScrobbleWindow windowId={SCROBBLE_WINDOW} />
    </AppStateProvider>,
  );
  if (album !== undefined) {
    type('Album', album);
  }
  lookUp();
  await screen.findByText(FILLED);
}

describe('what MusicBrainz fills in the scrobble window', () => {
  beforeEach(() => {
    MUSIC_BRAINZ_GATE.reset();
  });

  it('notes each field it filled', async () => {
    await filled();

    expect(field('Album')).toHaveValue('Whenever You Need Somebody');
    expect(field('Album')).toHaveAccessibleDescription(FROM_BRAINZ);
    expect(field('Length')).toHaveValue('3:33');
    expect(field('Length')).toHaveAccessibleDescription(FROM_BRAINZ);
  });

  it('drops each note once its field is edited', async () => {
    await filled();

    type('Album', 'Mine');

    expect(field('Album')).not.toHaveAccessibleDescription();
    expect(field('Length')).toHaveAccessibleDescription(FROM_BRAINZ);

    type('Length', '1:00');

    expect(screen.queryByText(FROM_BRAINZ)).not.toBeInTheDocument();
  });

  it('leaves a typed album alone and unmarked', async () => {
    await filled('Mine');

    expect(field('Album')).toHaveValue('Mine');
    expect(field('Album')).not.toHaveAccessibleDescription();
    expect(field('Length')).toHaveAccessibleDescription(FROM_BRAINZ);
  });
});
