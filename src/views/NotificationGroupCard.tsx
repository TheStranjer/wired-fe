/**
 * Favourites, boosts or reactions on one post as one card (decision 15,
 * ../state/notificationGroups): the newest three actors' small avatars (when
 * the window shows avatars), the glyph, the newest actor and how many others,
 * the newest member's time and post excerpt, and a "show all" button listing
 * everyone. Every avatar, handle and listed actor opens that profile. Which
 * groups stand open is the buffer's `revealed` set, under the group's key.
 */
import type { JSX } from 'react';

import { openActor, withoutActor } from './notificationActor';
import { ActorButton, Excerpt } from './NotificationCard';
import styles from './NotificationCard.module.css';
import { GLYPHS } from './notificationCardWords';
import { viewerFor } from './postLineProps';
import { viaFor } from './via';
import { fullHandle } from '../accounts/handle';
import type { Account } from '../api/schemas/account';
import { useLocale } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';
import { t } from '../i18n/translate';
import type { ClickModifiers } from '../lib/clickModifiers';
import type { GroupedKind, NotificationGroup } from '../state/notificationGroups';
import { bufferFor, displayFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { Avatar } from '../ui/Avatar';
import { CardTime } from '../ui/CardTime';
import { onMiddleClick } from '../ui/middleClick';
import { ViaMark } from '../ui/ViaMark';

/** The most avatars a group shows in its header. */
const MAX_FACES = 3;

/** The sentence of each kind that groups. */
const SENTENCES: Record<GroupedKind, MessageKey> = {
  favourite: 'views.notification_card.favourite_group',
  reblog: 'views.notification_card.reblog_group',
  reaction: 'views.notification_card.reaction_group',
};

/** Props of {@link NotificationGroupCard}. */
export type NotificationGroupCardProps = {
  readonly windowId: string;
  readonly group: NotificationGroup;
};

/** One actor of a group: who they are, their `user@host`, and the way to their profile. */
type Actor = {
  readonly account: Account;
  readonly handle: string;
  readonly open: (click: ClickModifiers) => void;
};

/** The group's actors: the newest, and all of them newest first, each once. */
type Actors = { readonly newest: Actor; readonly all: readonly Actor[] };

/** The actors of the group, as the window's account names and opens them. */
function useActors({ windowId, group }: NotificationGroupCardProps): Actors {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const { origin } = viewerFor(state, windowId);
  const actorOf = (account: Account): Actor => ({
    account,
    handle: fullHandle(account, origin),
    open: openActor({ state, go: dispatch }, windowId, account),
  });
  const accounts = new Map(
    group.lines.map(({ notification: { account } }) => [account.id, account] as const),
  );
  return {
    newest: actorOf(group.newest.notification.account),
    all: [...accounts.values()].map(actorOf),
  };
}

/** The newest actors' avatars in a row, each a button to the profile. */
function Faces({ actors }: { readonly actors: readonly Actor[] }): JSX.Element {
  return (
    <span className={styles['faces']}>
      {actors.slice(0, MAX_FACES).map(({ account, handle, open }) => (
        <button
          className={styles['face']}
          key={account.id}
          onAuxClick={onMiddleClick(open)}
          onClick={open}
          type="button"
        >
          <Avatar
            animate={false}
            handle={`@${handle}`}
            size="small"
            src={account.avatar}
            staticSrc={account.avatar_static}
          />
        </button>
      ))}
    </span>
  );
}

/** The glyph, then the newest actor (a button) and how many others did what. */
function Sentence(props: {
  readonly group: NotificationGroup;
  readonly actors: Actors;
}): JSX.Element {
  const { did, newest } = props.group;
  const { handle, open } = props.actors.newest;
  const name = `@${handle}`;
  const sentence = t(SENTENCES[did], { name, others: props.actors.all.length - 1 });
  const rest = withoutActor(sentence, name);
  return (
    <>
      <span aria-hidden="true" className={styles['glyph']}>
        {newest.notification.emoji ?? GLYPHS[did]}
      </span>
      <span className={styles['text']}>
        {rest === null ? (
          sentence
        ) : (
          <>
            <ActorButton handle={handle} open={open} /> {rest}
          </>
        )}
      </span>
    </>
  );
}

/** Every actor's name and handle, each a button to the profile. */
function Everyone({ actors }: { readonly actors: readonly Actor[] }): JSX.Element {
  return (
    <ul className={styles['everyone']}>
      {actors.map(({ account, handle, open }) => (
        <li key={account.id}>
          <button
            className={styles['actor']}
            onAuxClick={onMiddleClick(open)}
            onClick={open}
            type="button"
          >
            {`${account.display_name === '' ? account.username : account.display_name} @${handle}`}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One group of notifications as a compact card. */
export function NotificationGroupCard(props: NotificationGroupCardProps): JSX.Element {
  useLocale();
  const { windowId, group } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const actors = useActors(props);
  const expanded = bufferFor(state, windowId).revealed.has(group.key);
  const via = viaFor(state, windowId, group.newest.key);
  return (
    <div className={styles['compact']}>
      <div className={styles['header']}>
        {displayFor(state, windowId).avatars ? <Faces actors={actors.all} /> : undefined}
        <Sentence actors={actors} group={group} />
        {via === null ? undefined : <ViaMark via={via} form="card" />}
        <CardTime
          date={new Date(group.newest.notification.created_at)}
          format={state.settings.clockFormat}
          timestamps={state.settings.timestamps}
        />
        <button
          aria-expanded={expanded}
          className={styles['toggle']}
          onClick={() => {
            dispatch({ type: 'toggleReveal', windowId, key: group.key });
          }}
          type="button"
        >
          {t('views.notification_card.show_all')}
        </button>
      </div>
      {expanded ? <Everyone actors={actors.all} /> : undefined}
      <Excerpt line={group.newest} windowId={windowId} />
    </div>
  );
}
