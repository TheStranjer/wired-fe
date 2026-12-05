/**
 * The metadata suffix of one post row: everything that follows the body, in
 * ` ✉  ↩2 ⟳1 ★5 🔥2 (edited)`. Purely presentational (AGENTS.md "Layout"): it
 * holds no state, asks the backend for nothing, and says nothing at all about
 * a plain public post nobody has answered, boosted, favourited or reacted to.
 * Which pieces exist is views/postView's reading of the status; here each one
 * only picks its glyph, its words and its colour — the viewer's own marks come
 * out in the accent colour, so each also carries the words colour alone cannot
 * tell assistive technology. A card draws the audience (./AudienceMark) and
 * the bookmark with pixel glyphs; a line keeps text glyphs (decision 20). A
 * card also hands in what pressing a tally does (WFE-458), which makes that
 * tally a button (./TallyToken).
 */
import { Fragment } from 'react';
import type { JSX, ReactNode } from 'react';

import { AudienceMark } from './AudienceMark';
import { Glyph } from './Glyph';
import styles from './PostMeta.module.css';
import { ReactionChip } from './ReactionChip';
import type { PostReaction } from './ReactionChip';
import { type TallyActions, type TallyTarget, type Token, TallyToken } from './TallyToken';
import { formatNumber } from '../i18n/format';
import { useLocale, useT } from '../i18n/I18nProvider';
import type { MessageKey, Translate } from '../i18n/messages';

/** The audiences a post can have: the ui twin of api's Visibility, which this
 * layer may not import (AGENTS.md "Layout"). */
type PostVisibility = 'public' | 'unlisted' | 'private' | 'direct' | 'local';

/** What the backend counted on a post. */
type PostCounts = {
  readonly replies: number;
  readonly boosts: number;
  readonly favourites: number;
};

/** What the viewer has already done to a post themselves. */
type PostMine = {
  readonly boosted: boolean;
  readonly favourited: boolean;
  readonly bookmarked: boolean;
};

/** Props of {@link PostMeta}: everything the row knows about a post after its
 * body. {@link PostRowProps} takes the whole set, so it is the one exported
 * type here. */
export type PostMetaProps = {
  /** Who could see the post; the public audience shows no glyph at all. */
  readonly visibility: PostVisibility;
  /** The three tallies; each shows only above zero. */
  readonly counts: PostCounts;
  /** The viewer's own marks, which light the boost, favourite and bookmark up. */
  readonly mine: PostMine;
  /** The reactions, in the order the backend sent them. */
  readonly reactions: readonly PostReaction[];
  /** Whether the author edited the post after posting it. */
  readonly edited: boolean;
};

/** What the suffix needs to speak: its words, its figures and whether it is a card's. */
type Speech = { readonly t: Translate; readonly locale: string; readonly card: boolean };

/** One tally piece that says nothing about the viewer. */
function plain(key: string, text: ReactNode): Token {
  return { key, text, own: false, title: null };
}

/** One tally piece the viewer's own mark lights up, naming itself to them. */
function own(key: string, text: ReactNode, title: string): Token {
  return { key, text, own: true, title };
}

/** A card's bookmark: the pixel glyph, with the words as its hidden text. */
function BookmarkGlyph({ label }: { readonly label: string }): JSX.Element {
  return (
    <span className={styles['bookmark']}>
      <span className={styles['visuallyHidden']}>{label}</span>
      <Glyph name="bookmark" />
    </span>
  );
}

/** The viewer's bookmark: the emoji in a line, the pixel glyph on a card. */
function bookmarkToken({ t, card }: Speech): Token {
  const you = t('ui.post_meta.you_bookmarked');
  return own('bookmark', card ? <BookmarkGlyph label={you} /> : '🔖', you);
}

/** The accessible name of each counter's button, with how many it shows. */
const PRESS_NAMES = {
  replies: 'ui.post_meta.see_replies',
  boosts: 'ui.post_meta.see_boosted',
  favourites: 'ui.post_meta.see_favourited',
} as const satisfies Partial<Record<TallyTarget, MessageKey>>;

/** One counter: its glyph and figure, lit up with {@link you} when the viewer is in it. */
function counter(
  speech: Speech,
  tally: { readonly target: keyof typeof PRESS_NAMES; readonly count: number },
  you: string | null,
): Token {
  const { t, locale } = speech;
  const { target, count } = tally;
  const glyph = { replies: '↩', boosts: '⟳', favourites: '★' }[target];
  const text = `${glyph}${formatNumber(locale, count)}`;
  const press = { target, name: t(PRESS_NAMES[target], { count }) };
  return { ...(you === null ? plain(target, text) : own(target, text, you)), press };
}

/** The counters, each only above zero, and the viewer's bookmark. */
function tallyTokens(speech: Speech, counts: PostCounts, mine: PostMine): readonly Token[] {
  const { t } = speech;
  const tokens: Token[] = [];
  if (counts.replies > 0) {
    tokens.push(counter(speech, { target: 'replies', count: counts.replies }, null));
  }
  if (counts.boosts > 0) {
    const you = mine.boosted ? t('ui.post_meta.you_boosted') : null;
    tokens.push(counter(speech, { target: 'boosts', count: counts.boosts }, you));
  }
  if (counts.favourites > 0) {
    const you = mine.favourited ? t('ui.post_meta.you_favourited') : null;
    tokens.push(counter(speech, { target: 'favourites', count: counts.favourites }, you));
  }
  if (mine.bookmarked) {
    tokens.push(bookmarkToken(speech));
  }
  return tokens;
}

/** One reaction as its emoji followed by how many sent it. */
function reactionToken(t: Translate, reaction: PostReaction): Token {
  const { name, count, me } = reaction;
  const key = `reaction:${name}`;
  const text = <ReactionChip reaction={reaction} />;
  const you = t('ui.post_meta.you_reacted', { name });
  const press = {
    target: 'reactions',
    name: t('ui.post_meta.see_reacted', { name, count }),
  } as const;
  return { ...(me ? own(key, text, you) : plain(key, text)), press };
}

/** Every piece after the audience in reading order: tallies, reactions, edit. */
function allTokens(speech: Speech, props: PostMetaProps): readonly Token[] {
  const { counts, mine, reactions, edited } = props;
  const tokens = [
    ...tallyTokens(speech, counts, mine),
    ...reactions.map((reaction) => reactionToken(speech.t, reaction)),
  ];
  return edited ? [...tokens, plain('edited', speech.t('ui.post_meta.edited'))] : tokens;
}

/** A post row's tallies, which nothing happens to on a press. */
const NO_ACTIONS: TallyActions = {};

/** Everything that follows a post's body: the audience, then the tallies. */
export function PostMeta(
  props: PostMetaProps & {
    readonly card?: boolean;
    readonly actions?: TallyActions | undefined;
  },
): JSX.Element {
  const { visibility, actions = NO_ACTIONS } = props;
  const card = props.card === true;
  const locale = useLocale();
  const tokens = allTokens({ t: useT(), locale, card }, props);

  return (
    <>
      {visibility === 'public' ? undefined : (
        <>
          {' '}
          <AudienceMark card={card} visibility={visibility} />
        </>
      )}
      {tokens.length === 0 ? undefined : (
        <span className={styles['tally']}>
          {'  '}
          {tokens.map((token, index) => (
            <Fragment key={token.key}>
              {index === 0 ? undefined : ' '}
              <TallyToken actions={actions} token={token} />
            </Fragment>
          ))}
        </span>
      )}
    </>
  );
}
