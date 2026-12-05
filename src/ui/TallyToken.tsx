/**
 * One piece of a post's metadata suffix (WFE-458): the viewer's own marks in
 * the accent colour, and, where the caller gives its kind of tally something to
 * do, a button named for what pressing it shows.
 */
import type { JSX, ReactNode } from 'react';

import styles from './PostMeta.module.css';

/** The tallies that can be pressed. */
export type TallyTarget = 'replies' | 'boosts' | 'favourites' | 'reactions';

/** What a press on each kind of tally does; a kind not listed is plain text. */
export type TallyActions = Readonly<Partial<Record<TallyTarget, () => void>>>;

/** One piece of the suffix: what it shows, and whether the viewer's own mark
 * lights it up, in which case the words colour alone cannot carry come with it. */
export type Token = {
  readonly key: string;
  readonly text: ReactNode;
  readonly own: boolean;
  readonly title: string | null;
  /** The kind of tally and the button's accessible name; absent for plain pieces. */
  readonly press?: { readonly target: TallyTarget; readonly name: string };
};

/** One tally piece: a button when {@link props.actions} has something for it. */
export function TallyToken(props: {
  readonly token: Token;
  readonly actions: TallyActions;
}): JSX.Element {
  const { own, press, text, title } = props.token;
  const action = press === undefined ? undefined : props.actions[press.target];
  const className = own ? styles['own'] : undefined;
  if (action === undefined) {
    return (
      <span className={className} title={title ?? undefined}>
        {text}
      </span>
    );
  }
  return (
    <button
      aria-label={press?.name}
      className={[styles['button'], className].join(' ')}
      onClick={action}
      title={title ?? undefined}
      type="button"
    >
      {text}
    </button>
  );
}
