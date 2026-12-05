/**
 * Tests for the post language control (WFE-467): what the button shows and is
 * named, the order of its rows, "Other…" and its validation, "None", and that a
 * pick becomes the account's default for the session.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { type JSX, useState } from 'react';
import { describe, expect, it } from 'vitest';

import { PostLanguageControl } from './PostLanguageControl';
import { initialAppState } from '../state/appState';
import { AppStateProvider, useAppState } from '../state/StateContext';

const KEY = 'https://wired.example#1';

/** One box holding its own pick, beside what the session remembers. */
function Box(props: {
  readonly replyTo?: string;
  readonly accountKey?: string | null;
}): JSX.Element {
  const [chosen, setChosen] = useState<string>();
  const { postLanguage } = useAppState();
  const accountKey = props.accountKey === undefined ? KEY : props.accountKey;
  return (
    <>
      <PostLanguageControl
        accountKey={accountKey}
        chosen={chosen}
        onChoose={setChosen}
        replyTo={props.replyTo}
      />
      <output>{`box=${String(chosen)} session=${String(postLanguage.picked.get(KEY))}`}</output>
    </>
  );
}

/** Draw {@link box} over a fresh state. */
function draw(box: JSX.Element): void {
  render(<AppStateProvider initial={initialAppState()}>{box}</AppStateProvider>);
}

/** The control's button, by what its name says after "Post language: ". */
function button(named: string): HTMLElement {
  return screen.getByRole('button', { name: `Post language: ${named}` });
}

/** The texts of the open menu's rows, without their ticks. */
function rows(): readonly string[] {
  return Array.from(screen.getByRole('menu').children, (row) =>
    row.textContent.replace(/^\[.\] /u, ''),
  );
}

/** Open the menu of the button named {@link from} and choose the row reading {@link row}. */
function choose(from: string, row: string): void {
  fireEvent.click(button(from));
  fireEvent.click(screen.getByText(row));
}

/** Type {@link value} into the "Other…" field and press Enter. */
function enter(value: string): void {
  const field = screen.getByRole('combobox', { name: 'Two-letter language code' });
  fireEvent.change(field, { target: { value } });
  fireEvent.keyDown(field, { key: 'Enter' });
}

describe(PostLanguageControl, () => {
  it('shows the code and lists the default first, then the UI languages, Other and None', () => {
    draw(<Box replyTo="ja" />);

    expect(button('Japanese, ja')).toHaveTextContent('ja▾');

    fireEvent.click(button('Japanese, ja'));

    expect(rows()).toStrictEqual([
      'ja — Japanese',
      'en — English',
      'es — Spanish',
      'ru — Russian',
      'zh — Chinese',
      'de — German',
      'Other…',
      'None',
    ]);
  });

  it('keeps a pick in the box and as the account’s default for the session', () => {
    draw(<Box />);
    choose('English, en', 'de — German');

    expect(button('German, de')).toHaveTextContent('de▾');
    expect(screen.getByRole('status')).toHaveTextContent('box=de session=de');

    fireEvent.click(button('German, de'));

    expect(rows()[0]).toBe('de — German');
  });

  it('picks None, which then comes first once it is the default', () => {
    draw(<Box />);
    choose('English, en', 'None');

    expect(button('None')).toHaveTextContent('--▾');
    expect(screen.getByRole('status')).toHaveTextContent(/^box= session=$/u);

    fireEvent.click(button('None'));

    expect(rows()[0]).toBe('None');
    expect(rows().filter((row) => row === 'None')).toHaveLength(1);
  });

  it('takes any two-letter code through Other, refusing anything else', () => {
    draw(<Box />);
    choose('English, en', 'Other…');
    enter('fra');

    expect(screen.getByText('A language code is two lowercase letters')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();

    enter('fr');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button('French, fr')).toHaveTextContent('fr▾');
  });

  it('leaves the box alone when Other is cancelled', () => {
    draw(<Box />);
    choose('English, en', 'Other…');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('status')).toHaveTextContent('box=undefined');
  });

  it('keeps a pick in the box alone when no account stands behind it', () => {
    draw(<Box accountKey={null} />);
    choose('English, en', 'de — German');

    expect(screen.getByRole('status')).toHaveTextContent('box=de session=undefined');
  });
});
