/**
 * One post as one scrollback line, IRC style:
 * `[a3] 23:04 <alice@m.example> present day, present time`. Purely
 * presentational: mapping an API Status onto these props is the timeline
 * slice's job; the ui layer never sees API types (AGENTS.md "Layout").
 * A boost adds the dim line of who boosted it above the row, under the reason
 * line when one is given; a reply adds who it answers before the body,
 * everything the backend counted sits after the body in {@link PostMeta}, a
 * quote it carries adds the dim ┌ excerpt line under it in {@link QuoteBlock},
 * and the post's poll and attachments — if it has any — open as lines of their
 * own below it in {@link PollView} and {@link MediaList}.
 */
import type { JSX } from 'react';

import { BoostLine } from './BoostLine';
import { MediaList } from './MediaList';
import { PollView } from './PollView';
import { PostBody } from './PostBody';
import { PostMeta } from './PostMeta';
import styles from './PostRow.module.css';
import { PostRowHead } from './PostRowHead';
import type { PostRowProps } from './postRowTypes';
import { QuoteBlock } from './QuoteBlock';
import { postArticleProps } from './rowClick';
import { useT } from '../i18n/I18nProvider';

export type { PostRowProps } from './postRowTypes';

/** The parts of {@link PostRowProps} the post's own line draws: everything but
 * why it is there and who boosted it above, the poll and media lines below, how
 * the row itself is selected and how it routes clicks, and its DOM node. */
type LineProps = Omit<
  PostRowProps,
  | 'reason'
  | 'boostedBy'
  | 'onSelectBooster'
  | 'poll'
  | 'media'
  | 'sensitive'
  | 'autoExpand'
  | 'onOpenMedia'
  | 'selected'
  | 'onSelect'
  | 'onPop'
  | 'onContentLink'
  | 'ref'
>;

/** The line itself: the label, the clock, the nick, who the post answers, its
 * body, everything the backend counted after it and its quote's ┌ line below. */
function PostLine(props: LineProps): JSX.Element {
  const { spoilerText, revealed, visibility, counts, mine, reactions, edited, onToggleReveal } =
    props;

  return (
    <>
      <PostRowHead
        author={props.author}
        clockFormat={props.clockFormat}
        date={props.date}
        label={props.label}
        onSelectAuthor={props.onSelectAuthor}
        pinned={props.pinned}
        replyTo={props.replyTo}
        via={props.via}
      />
      <PostBody
        contentHtml={props.contentHtml}
        emojis={props.emojis}
        hasQuoteCard={props.quote !== null}
        spoilerText={spoilerText}
        revealed={revealed}
        onToggleReveal={onToggleReveal}
      />
      <PostMeta
        counts={counts}
        edited={edited}
        mine={mine}
        reactions={reactions}
        visibility={visibility}
      />
      {props.quote === null ? undefined : <QuoteBlock {...props.quote} />}
    </>
  );
}

/** One post as a chat line; clicking the row selects it, clicking the nick opens the author. */
export function PostRow(props: PostRowProps): JSX.Element {
  const { boostedBy, onSelectBooster, poll, media, sensitive, autoExpand, ...rest } = props;
  const { onOpenMedia, selected, ref, reason, ...line } = rest;
  const { onSelect, onPop, onContentLink } = line;
  const t = useT();
  return (
    <article
      {...postArticleProps({
        label: line.label,
        fullHandle: line.author.fullHandle,
        selected,
        onSelect,
        onPop,
        onContentLink,
        t,
      })}
      className={[styles['row'], selected ? styles['selected'] : undefined].join(' ')}
      ref={ref}
    >
      {reason}
      {boostedBy === null ? undefined : (
        <BoostLine boostedBy={boostedBy} onSelectBooster={onSelectBooster} />
      )}
      <PostLine {...line} />
      {poll === null ? undefined : (
        <PollView clockFormat={line.clockFormat} label={line.label} poll={poll} />
      )}
      <MediaList
        autoExpand={autoExpand}
        items={media}
        onOpenMedia={onOpenMedia}
        sensitive={sensitive}
      />
    </article>
  );
}
