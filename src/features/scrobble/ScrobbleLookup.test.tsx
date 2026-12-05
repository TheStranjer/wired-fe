/**
 * Looking the link up from the scrobble window: what it says in each state,
 * what it fills and what it leaves alone, and what starts or aborts a lookup.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ScrobbleWindow } from './ScrobbleWindow';
import itunes from '../../api/fixtures/trackLookup/itunesLookup.json';
import spotify from '../../api/fixtures/trackLookup/spotify.json';
import split from '../../api/fixtures/trackLookup/youtubeSplit.json';
import topic from '../../api/fixtures/trackLookup/youtubeTopic.json';
import { MUSIC_BRAINZ_GATE } from '../../api/trackLookup/musicbrainz';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import type { AppAction } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { SCROBBLE_WINDOW, scrobbleState, serveScrobble } from '../../test/scrobble';
import { answerFetch, hangFetch } from '../../test/trackLookup';
import { button, field, lookUp, type } from '../../test/trackLookupFields';

const LINK = 'https://youtu.be/dQw4w9WgXcQ';
const CANONICAL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const OEMBED = `https://www.youtube.com/oembed?url=${encodeURIComponent(CANONICAL)}&format=json`;
const FILLED = 'Filled in from YouTube.';
const GUESSED = 'Guessed from the video — check it.';

/** Draw the window over a state moved on by {@link actions}. */
function show(actions: readonly AppAction[] = []): void {
  render(
    <StrictMode>
      <AppStateProvider initial={scrobbleState(WIRED_CAPABILITIES, actions)}>
        <ScrobbleWindow windowId={SCROBBLE_WINDOW} />
      </AppStateProvider>
    </StrictMode>,
  );
}

describe('the scrobble window’s lookup', () => {
  beforeEach(() => {
    MUSIC_BRAINZ_GATE.reset();
  });

  it('says it is looking, with the button off, until the answer', () => {
    hangFetch();
    show();

    expect(screen.queryByText('Looking up…')).not.toBeInTheDocument();

    lookUp();

    expect(screen.getByText('Looking up…')).toHaveAttribute('aria-live', 'polite');
    expect(button()).toBeDisabled();
  });

  it('fills the fields and makes the link canonical', async () => {
    answerFetch(topic);
    show();

    lookUp();

    await screen.findByText(FILLED);

    expect(screen.getByText(FILLED)).toBeInTheDocument();
    expect(field('Link')).toHaveValue(CANONICAL);
    expect(field('Title')).toHaveValue('Get Lucky');
    expect(field('Artist')).toHaveValue('Daft Punk');
    expect(screen.queryByText(GUESSED)).not.toBeInTheDocument();
  });

  it('names Apple Music as the source of an Apple link', async () => {
    answerFetch(itunes);
    show();

    lookUp('https://music.apple.com/us/album/get-lucky/617154241?i=617154366');

    await screen.findByText('Filled in from Apple Music.');

    expect(field('Album')).toHaveValue('Random Access Memories');
    expect(field('Length')).toHaveValue('6:09');
    expect(screen.queryByText(GUESSED)).not.toBeInTheDocument();
  });

  it('names SoundCloud when the track came from there', async () => {
    answerFetch({ title: 'Flickermood by Forss', author_name: 'Forss' });
    show();

    lookUp('https://soundcloud.com/forss/flickermood');

    await screen.findByText('Filled in from SoundCloud.');

    expect(screen.getByText('Filled in from SoundCloud.')).toBeInTheDocument();
    expect(field('Title')).toHaveValue('Flickermood');
    expect(field('Artist')).toHaveValue('Forss');
  });

  it('notes a guessed artist until the artist is edited', async () => {
    answerFetch(split);
    show();
    lookUp();
    await screen.findByText(FILLED);

    expect(field('Artist')).toHaveAccessibleDescription(GUESSED);

    type('Title', 'Mine');

    expect(screen.getByText(GUESSED)).toBeInTheDocument();

    type('Artist', 'Rick');

    expect(screen.queryByText(GUESSED)).not.toBeInTheDocument();
  });

  it('asks for the artist Spotify does not share, until there is one', async () => {
    const hint = "Spotify doesn't share the artist — fill it in.";
    answerFetch(spotify);
    show();

    lookUp('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=x');
    await screen.findByText('Filled in from Spotify.');

    expect(field('Title')).toHaveValue('Never Gonna Give You Up');
    expect(field('Artist')).toHaveValue('');
    expect(field('Artist')).toHaveAccessibleDescription(hint);

    type('Artist', 'Rick Astley');

    expect(screen.queryByText(hint)).not.toBeInTheDocument();
  });

  it('never overwrites what was typed, even on a second lookup', async () => {
    const fetched = answerFetch(split);
    show();
    type('Title', 'My title');
    lookUp();
    await screen.findByText(FILLED);

    MUSIC_BRAINZ_GATE.reset();
    fireEvent.click(button());
    await screen.findByText(FILLED);

    expect(fetched.mock.calls.filter(([url]) => url === OEMBED)).toHaveLength(2);
    expect(field('Title')).toHaveValue('My title');
    expect(field('Artist')).toHaveValue('Rick Astley');
  });

  it.each([
    [404, "The track wasn't found."],
    [500, "The service didn't answer."],
    [200, "The answer couldn't be read."],
  ])('says why a %i answer failed', async (status, reason) => {
    answerFetch({}, status);
    show();

    lookUp();

    await screen.findByText(`Couldn't look this link up. ${reason}`);

    expect(screen.getByText(`Couldn't look this link up. ${reason}`)).toBeInTheDocument();
  });

  it('says a link it cannot look up is for the user to fill', async () => {
    show();

    lookUp('https://music.example/duvet');

    await screen.findByText("This link can't be looked up. Fill in the fields yourself.");

    expect(
      screen.getByText("This link can't be looked up. Fill in the fields yourself."),
    ).toBeInTheDocument();
  });

  it('looks up on Enter in the link, but not on Ctrl+Enter or other keys', () => {
    const fetched = hangFetch();
    show();
    type('Link', LINK);

    fireEvent.keyDown(field('Link'), { key: 'a' });
    fireEvent.keyDown(field('Link'), { key: 'Enter', ctrlKey: true });

    expect(screen.queryByText('Looking up…')).not.toBeInTheDocument();

    fetched.mockClear();
    fireEvent.keyDown(field('Link'), { key: 'Enter' });

    expect(fetched).toHaveBeenCalledExactlyOnceWith(OEMBED, expect.anything());
  });

  it('aborts the lookup in flight when a new one starts', () => {
    const fetched = hangFetch();
    show();
    lookUp();

    fireEvent.keyDown(field('Link'), { key: 'Enter' });

    expect(fetched.mock.calls.map(([, init]) => init?.signal?.aborted)).toStrictEqual([
      true,
      false,
    ]);
  });

  it('looks up once when opened with a link to look up', async () => {
    const fetched = answerFetch(topic);

    show([{ type: 'scrobbleEdit', windowId: SCROBBLE_WINDOW, patch: { link: LINK, asked: true } }]);

    await screen.findByText(FILLED);

    expect(screen.getByText(FILLED)).toBeInTheDocument();
    expect(fetched.mock.calls.filter(([url]) => url === OEMBED)).toHaveLength(1);
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('starts over after a send', async () => {
    answerFetch(split);
    show();
    type('Album', 'typed');
    lookUp();
    await screen.findByText(FILLED);
    vi.restoreAllMocks();
    const sent = serveScrobble();

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await vi.waitFor(() => {
      expect(field('Title')).toHaveValue('');
    });

    expect(sent).toHaveLength(1);
    expect(screen.queryByText(FILLED)).not.toBeInTheDocument();
  });
});
