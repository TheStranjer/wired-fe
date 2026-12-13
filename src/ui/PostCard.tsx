/**
 * One post drawn as a card (decision 15), the twin of {@link PostRow}: a dim
 * frame whose top line carries the label `[a3]` and the time, the author's
 * avatar beside their display name and handle, then the body, quote, poll,
 * attachments and metadata, all in the same parts the row uses. Purely
 * presentational, with the same props as the row plus the avatars, the display
 * name, whether avatars and images show and the action bar's command lines;
 * without images the attachments are the row's placeholder lines. A boost adds
 * who boosted it above the author. The author's latest listen, when there is
 * one, sits under those (decision 23), then any Connected reason line (decision 28).
 * A link preview ({@link LinkCard}) sits under
 * the body unless the post has attachments, a quote or a closed content
 * warning. The bar of {@link PostActions} closes the
 * card and carries the counts; the audience, the pressable tallies, the
 * reactions and the edit mark stay above it in {@link CardMeta}.
 */
import type { JSX } from 'react';

import { Avatar } from './Avatar';
import { CardBoost } from './CardBoost';
import { cardClassKeys, dmStrip } from './cardDm';
import { CardHead } from './CardHead';
import { CardMeta } from './CardMeta';
import { LinkCard } from './LinkCard';
import { MediaGrid } from './MediaGrid';
import { MediaList } from './MediaList';
import { PollView } from './PollView';
import { PostActions } from './PostActions';
import { PostBody } from './PostBody';
import styles from './PostCard.module.css';
import { CardIdentity } from './PostCardParts';
import type { PostCardProps } from './postCardTypes';
import { ProfileButton } from './ProfileButton';
import { QuoteBlock } from './QuoteBlock';
import { postArticleProps } from './rowClick';
import { useT } from '../i18n/I18nProvider';

export type { PostCardProps } from './postCardTypes';

/** The attachments: a grid of images, or the row's placeholder lines without images. */
function CardMedia(props: PostCardProps): JSX.Element {
  const { media, spoilerText, revealed, onOpenMedia, autoExpand, sensitive } = props;
  return props.showImages ? (
    <MediaGrid
      autoExpand={autoExpand}
      items={media}
      onOpenMedia={onOpenMedia}
      sensitive={sensitive}
      warned={spoilerText !== '' && !revealed}
    />
  ) : (
    <MediaList
      autoExpand={autoExpand}
      items={media}
      onOpenMedia={onOpenMedia}
      sensitive={sensitive}
    />
  );
}

/** The link preview, unless attachments or a quote take its place or the post
 * is still behind its content warning. */
function CardPreview(props: PostCardProps): JSX.Element | null {
  const { preview, media, quote, spoilerText, revealed } = props;
  const closed = spoilerText !== '' && !revealed;
  if (preview === null || media.length > 0 || quote !== null || closed) {
    return null;
  }
  return <LinkCard {...preview} showImage={props.showImages} />;
}

/** Everything under the identity: the body, the preview, the quote, the poll, the
 * attachments, the metadata and the action bar. */
function CardContent(props: PostCardProps): JSX.Element {
  const { quote, poll, spoilerText, revealed, onToggleReveal } = props;
  return (
    <>
      <div className={styles['body']}>
        <PostBody
          card
          contentHtml={props.contentHtml}
          emojis={props.emojis}
          hasQuoteCard={quote !== null}
          onToggleReveal={onToggleReveal}
          revealed={revealed}
          spoilerText={spoilerText}
        />
      </div>
      <CardPreview {...props} />
      {quote === null ? undefined : <QuoteBlock {...quote} card />}
      {poll === null ? undefined : (
        <PollView clockFormat={props.clockFormat} label={props.label} poll={poll} />
      )}
      <CardMedia {...props} />
      <div className={styles['meta']}>
        <CardMeta {...props} />
      </div>
      <PostActions
        counts={props.counts}
        label={props.label}
        lines={props.actionLines}
        mine={props.mine}
        onAction={props.onAction}
        own={props.author.self}
        picker={props.reactPicker}
        reactions={props.reactions}
        readOnly={props.readOnly}
        visibility={props.visibility}
      />
    </>
  );
}

/** The author's picture beside the text; a chat bubble goes without one. */
function CardAvatar(
  props: Pick<PostCardProps, 'author' | 'showAvatar' | 'chat' | 'onSelectAuthor'>,
): JSX.Element | null {
  const { author, showAvatar, chat, onSelectAuthor } = props;
  if (!showAvatar || chat !== null) {
    return null;
  }
  return (
    <ProfileButton form="picture" handle={author.fullHandle} onOpen={onSelectAuthor}>
      <Avatar
        animate={false}
        handle={author.fullHandle}
        size="medium"
        src={author.avatar.src}
        staticSrc={author.avatar.staticSrc}
      />
    </ProfileButton>
  );
}

/** The avatar beside the identity and the content. */
function CardMain(props: PostCardProps): JSX.Element {
  const { author, chat } = props;
  return (
    <div className={styles['main']}>
      <CardAvatar
        author={author}
        chat={chat}
        onSelectAuthor={props.onSelectAuthor}
        showAvatar={props.showAvatar}
      />
      <div className={styles['text']}>
        <CardIdentity
          author={author}
          chat={chat}
          onSelectAuthor={props.onSelectAuthor}
          replyTo={props.replyTo}
        />
        <CardContent {...props} />
      </div>
    </div>
  );
}

/** One post as a card; clicking it selects it, clicking the avatar, the name or the nick opens the author. */
export function PostCard(props: PostCardProps): JSX.Element {
  const { author, selected, ref } = props;
  const t = useT();
  return (
    <article
      {...postArticleProps({
        label: props.label,
        fullHandle: author.fullHandle,
        selected,
        direct: props.visibility === 'direct',
        onSelect: props.onSelect,
        onPop: props.onPop,
        onContentLink: props.onContentLink,
        t,
      })}
      className={cardClassKeys(props, selected)
        .map((key) => styles[key])
        .join(' ')}
      ref={ref}
    >
      <CardHead
        clockFormat={props.clockFormat}
        date={props.date}
        dm={dmStrip(props)}
        label={props.label}
        pinned={props.pinned}
        selected={selected}
        timestamps={props.timestamps}
        via={props.via}
      />
      <CardBoost
        boostedBy={props.boostedBy}
        onSelectBooster={props.onSelectBooster}
        showAvatar={props.showAvatar}
      />
      {props.listen}
      {props.reason}
      <CardMain {...props} />
    </article>
  );
}
