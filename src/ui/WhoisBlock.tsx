/**
 * An IRC whois block (WFE-106): the account header a profile window shows
 * above its scrollback, one `***` line per piece of the whois answer — the
 * account's name and handle, its bio, one line per profile field, the
 * counters and join date, and the relationships that actually hold between
 * viewer and account. Purely presentational (AGENTS.md "Layout"): the
 * feature's loader maps the API entities onto these plain props; the bio and
 * field values are hostile remote HTML and render only through
 * {@link RemoteHtml} (decision 10). In a window drawn as cards they are
 * content, so they follow the `bodyFont` setting (decision 16).
 */
import type { JSX } from 'react';

import { ProfileMenu } from './ProfileMenu';
import { RemoteHtml } from './RemoteHtml';
import styles from './WhoisBlock.module.css';
import { WhoisLine } from './WhoisLine';
import { formatDay } from '../i18n/format';
import { useLocale, useT } from '../i18n/I18nProvider';
import type { MessageKey, Translate } from '../i18n/messages';
import type { ClickModifiers } from '../lib/clickModifiers';
import type { FollowList } from '../lib/followList';

/** One profile metadata row, as the whois block shows it. */
type WhoisField = {
  /** The field's own label, e.g. "site". */
  readonly name: string;
  /** The value as hostile remote HTML; {@link RemoteHtml} sanitizes it. */
  readonly valueHtml: string;
  /** Whether the backend verified the value's link. */
  readonly verified: boolean;
};

/** WhoisBlock's props: one account as the viewer sees it, in plain data. */
export type WhoisBlockProps = {
  /** The account's display name, or its username when it has none. */
  readonly displayName: string;
  /** The full `user@host` handle, without its leading `@`. */
  readonly handle: string;
  /** The bio as hostile remote HTML; '' shows no bio line at all. */
  readonly bioHtml: string;
  /** The profile metadata rows, in the order the server sent them. */
  readonly fields: readonly WhoisField[];
  /** The counters the backend reports for the account. */
  readonly counts: {
    readonly posts: number;
    readonly following: number;
    readonly followers: number;
  };
  /** The moment the account joined; the block shows its day as digits in the language in use. */
  readonly joined: Date;
  /** Which relationships between viewer and account actually hold. */
  readonly relationships: {
    readonly following: boolean;
    readonly followedBy: boolean;
    readonly blocked: boolean;
    readonly muted: boolean;
  };
  /** Open the list a counter names, as `/followers` or `/following` would. */
  readonly onShowList: (which: FollowList) => void;
  /** Set only on the viewer's own profile: adds the Edit profile button, which calls it. */
  readonly onEdit?: ((click: ClickModifiers) => void) | undefined;
  /** Report the account; absent (your own, or signed out) shows no menu. */
  readonly onReport?: (() => void) | undefined;
};

/** The account's own data in {@link WhoisBlockProps}: everything but the handlers. */
export type WhoisData = Omit<WhoisBlockProps, 'onShowList' | 'onEdit' | 'onReport'>;

/** The relationships in speaking order, each with the words it speaks. */
const RELATIONSHIPS: readonly [keyof WhoisBlockProps['relationships'], MessageKey][] = [
  ['following', 'ui.whois_block.following'],
  ['followedBy', 'ui.whois_block.followed_by'],
  ['blocked', 'ui.whois_block.blocked'],
  ['muted', 'ui.whois_block.muted'],
];

/** The words of the relationships that hold, in that order; empty if none. */
function relationshipWords(t: Translate, rel: WhoisBlockProps['relationships']): readonly string[] {
  return RELATIONSHIPS.filter(([flag]) => rel[flag]).map(([, key]) => t(key));
}

/** Remote words of the account: content in a card window, plain IRC text otherwise. */
function Content(props: { readonly html: string; readonly card: boolean }): JSX.Element {
  return (
    <span className={props.card ? styles['content'] : undefined}>
      <RemoteHtml html={props.html} inline />
    </span>
  );
}

/** One profile metadata row: its name, its sanitized value, and its mark. */
function FieldLine(props: { readonly field: WhoisField; readonly card: boolean }): JSX.Element {
  const { field, card } = props;
  const t = useT();
  return (
    <WhoisLine indent>
      {`${field.name}: `}
      <Content card={card} html={field.valueHtml} />
      {field.verified ? (
        <span className={styles['verified']} title={t('ui.whois_block.verified_title')}>
          <span className={styles['visuallyHidden']}>{t('ui.whois_block.verified')}</span>
          <span aria-hidden="true"> ✓</span>
        </span>
      ) : undefined}
    </WhoisLine>
  );
}

/** One counter that opens its list, named for what a press shows. */
function CountButton(
  props: Pick<WhoisBlockProps, 'handle' | 'onShowList'> & {
    readonly which: FollowList;
    readonly count: number;
  },
): JSX.Element {
  const { which, count, handle, onShowList } = props;
  const t = useT();
  return (
    <button
      aria-label={t(`ui.whois_block.show_${which}`, { count, handle })}
      className={styles['count']}
      onClick={() => {
        onShowList(which);
      }}
      type="button"
    >
      {t(`format.whois_${which}`, { count })}
    </button>
  );
}

/** The counters and the joined day, the two follow counts opening their lists. */
function CountsLine(
  props: Pick<WhoisBlockProps, 'counts' | 'joined' | 'handle' | 'onShowList'>,
): JSX.Element {
  const { counts, joined, handle, onShowList } = props;
  const locale = useLocale();
  const t = useT();
  const shared = { handle, onShowList };
  return (
    <WhoisLine indent>
      {`${t('format.whois_posts', { count: counts.posts })} · `}
      <CountButton {...shared} count={counts.following} which="following" />
      {' · '}
      <CountButton {...shared} count={counts.followers} which="followers" />
      {` · ${t('format.whois_joined', { joined: formatDay(locale, joined) })}`}
    </WhoisLine>
  );
}

/** The button of the viewer's own profile that opens its editor. */
function EditLine(props: { readonly onEdit: (click: ClickModifiers) => void }): JSX.Element {
  const t = useT();
  return (
    <WhoisLine indent>
      <button
        className={styles['edit']}
        onClick={(event) => {
          props.onEdit(event);
        }}
        type="button"
      >
        {t('ui.whois_block.edit_profile')}
      </button>
    </WhoisLine>
  );
}

/** The account header of a profile window, IRC whois style. */
export function WhoisBlock(props: WhoisBlockProps & { readonly card?: boolean }): JSX.Element {
  const { displayName, handle, bioHtml, fields, counts, joined, relationships, onShowList } = props;
  const { card = false, onReport } = props;
  const t = useT();
  const words = relationshipWords(t, relationships);
  return (
    <div className={styles['block']}>
      <WhoisLine>{`${displayName} (@${handle})`}</WhoisLine>
      {bioHtml === '' ? undefined : (
        <WhoisLine indent>
          <Content card={card} html={bioHtml} />
        </WhoisLine>
      )}
      {fields.map((field, index) => (
        <FieldLine card={card} field={field} key={`${field.name}-${String(index)}`} />
      ))}
      <CountsLine counts={counts} handle={handle} joined={joined} onShowList={onShowList} />
      {words.length === 0 ? undefined : <WhoisLine indent>{words.join(' · ')}</WhoisLine>}
      {props.onEdit === undefined ? undefined : <EditLine onEdit={props.onEdit} />}
      {onReport === undefined ? undefined : <ProfileMenu handle={handle} onReport={onReport} />}
    </div>
  );
}
