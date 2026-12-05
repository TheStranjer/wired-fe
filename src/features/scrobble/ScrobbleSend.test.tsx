/**
 * Sending the scrobble form: the body, the success line, the cleared fields,
 * the hourglass while in flight, and a refusal that keeps what was typed.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { ScrobbleWindow } from './ScrobbleWindow';
import wired from '../../api/fixtures/scrobbles/wired.json';
import { hasFeature } from '../../capabilities/capabilities';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import {
  SCROBBLE_ORIGIN,
  SCROBBLE_URL,
  SCROBBLE_WINDOW,
  scrobbleState,
  serveScrobble,
} from '../../test/scrobble';
import { server } from '../../test/server';
import { GLYPHS } from '../../ui/glyphs';

/** Whether the instance still takes listens, as the app state has it. */
function Probe(): JSX.Element {
  const profile = useAppState().profiles.get(SCROBBLE_ORIGIN);
  const takes = profile !== undefined && hasFeature(profile.capabilities, 'scrobbles');
  return <output aria-label="probe">{String(takes)}</output>;
}

/** Draw the window. */
function show(): void {
  render(
    <AppStateProvider initial={scrobbleState(WIRED_CAPABILITIES)}>
      <ScrobbleWindow windowId={SCROBBLE_WINDOW} />
      <Probe />
    </AppStateProvider>,
  );
}

/** The text input labelled {@link name}. */
function field(name: string): HTMLElement {
  return screen.getByRole('textbox', { name });
}

/** Type {@link value} into the field labelled {@link name}. */
function type(name: string, value: string): void {
  fireEvent.change(field(name), { target: { value } });
}

/** The Send button. */
function send(): HTMLElement {
  return screen.getByRole('button', { name: 'Send' });
}

/** The glyph the Send button draws. */
function glyph(): string | null | undefined {
  return send().querySelector('path')?.getAttribute('d');
}

describe('sending a scrobble', () => {
  it('sends every field, prints the line and clears the fields', async () => {
    const sent = serveScrobble();
    show();
    type('Link', ' https://music.example/duvet ');
    type('Title', ' Duvet ');
    type('Artist', 'bôa');
    type('Album', 'Twilight');
    type('Length', '3:23');

    fireEvent.click(send());
    const line = await screen.findByText('♪ Now playing: bôa — Duvet');

    expect(line).toBeInTheDocument();
    expect(sent).toStrictEqual([
      {
        title: 'Duvet',
        artist: 'bôa',
        album: 'Twilight',
        length: 203_000,
        externalLink: 'https://music.example/duvet',
        visibility: 'public',
      },
    ]);

    for (const name of ['Link', 'Title', 'Artist', 'Album', 'Length']) {
      expect(field(name)).toHaveValue('');
    }

    expect(glyph()).toBe(GLYPHS.send);
  });

  it('sends a title alone on Ctrl+Enter from the audience', async () => {
    const sent = serveScrobble();
    show();
    type('Title', 'Duvet');

    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Visibility' }), {
      key: 'Enter',
      ctrlKey: true,
    });
    const line = await screen.findByText('♪ Now playing: Duvet');

    expect(line).toBeInTheDocument();
    expect(sent).toStrictEqual([{ title: 'Duvet', visibility: 'public' }]);
  });

  it('shows an hourglass and waits while the post is in flight', async () => {
    let answer = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post(SCROBBLE_URL, async () => {
        await gate;
        return HttpResponse.json(wired[0]);
      }),
    );
    show();
    type('Title', 'Duvet');

    fireEvent.keyDown(field('Title'), { key: 'Enter', ctrlKey: true });

    expect(glyph()).toBe(GLYPHS.hourglass);
    expect(send()).toBeDisabled();

    answer();
    const line = await screen.findByText('♪ Now playing: Duvet');

    expect(line).toBeInTheDocument();
    expect(glyph()).toBe(GLYPHS.send);
  });

  it('shows a 422 under the form and keeps the fields', async () => {
    serveScrobble({ error: 'Title is too long' }, 422);
    show();
    type('Title', 'Duvet');

    fireEvent.click(send());
    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('Title is too long');
    expect(field('Title')).toHaveValue('Duvet');
    expect(send()).toBeEnabled();
    expect(screen.getByLabelText('probe')).toHaveTextContent('true');
  });

  it('drops the capability of an instance that has no such endpoint', async () => {
    serveScrobble({ error: 'Not found' }, 404);
    show();
    type('Title', 'Duvet');

    fireEvent.click(send());
    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('HTTP 404: Not found');
    expect(screen.getByLabelText('probe')).toHaveTextContent('false');
  });
});
