/**
 * Who boosted a post, as the line above a card's author: the booster's small
 * picture when avatars show, then the {@link BoostLine} words. Purely
 * presentational.
 */
import type { JSX } from 'react';

import { Avatar } from './Avatar';
import { BoostLine } from './BoostLine';
import styles from './CardBoost.module.css';
import type { PostRowProps } from './PostRow';
import { ProfileButton } from './ProfileButton';
import type { ClickModifiers } from '../lib/clickModifiers';

/** Props of {@link CardBoost}. */
export type CardBoostProps = {
  /** Who boosted the post, with their picture; null when nothing boosted it. */
  readonly boostedBy:
    | (NonNullable<PostRowProps['boostedBy']> & {
        readonly avatar: { readonly src: string; readonly staticSrc: string };
      })
    | null;
  /** Whether avatars show. */
  readonly showAvatar: boolean;
  /** Called with the click when the booster's picture or nick is clicked; omit
   * to leave them plain. */
  readonly onSelectBooster?: ((click: ClickModifiers) => void) | undefined;
};

/** The booster's small picture, a button to their profile when there is a way there. */
function BoosterAvatar(props: {
  readonly boostedBy: NonNullable<CardBoostProps['boostedBy']>;
  readonly onSelect: CardBoostProps['onSelectBooster'];
}): JSX.Element {
  const { boostedBy, onSelect } = props;
  const picture = (
    <Avatar
      animate={false}
      handle={boostedBy.fullHandle}
      size="small"
      src={boostedBy.avatar.src}
      staticSrc={boostedBy.avatar.staticSrc}
    />
  );
  return onSelect === undefined ? (
    picture
  ) : (
    <ProfileButton form="picture" handle={boostedBy.fullHandle} onOpen={onSelect}>
      {picture}
    </ProfileButton>
  );
}

/** Who boosted the post, with their small picture when avatars show. */
export function CardBoost(props: CardBoostProps): JSX.Element | null {
  const { boostedBy, showAvatar, onSelectBooster } = props;
  if (boostedBy === null) {
    return null;
  }
  return (
    <div className={styles['boost']}>
      {showAvatar ? <BoosterAvatar boostedBy={boostedBy} onSelect={onSelectBooster} /> : undefined}
      <BoostLine boostedBy={boostedBy} onSelectBooster={onSelectBooster} />
    </div>
  );
}
