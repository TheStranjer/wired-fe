/**
 * The notice a filtered post collapses behind (decision 15). In cards it is
 * `[a3] Filtered: {titles}` with a Show button; in lines it is one dim line,
 * `[a3] [filtered: {titles}]`, which is itself the button. Once the post is
 * open the notice stays above it and closes it again. Collapsed, it is the
 * whole entry, so it is named and selected as one; presentational only.
 */
import type { JSX, Ref } from 'react';

import styles from './FilteredNotice.module.css';
import { postArticleProps } from './rowClick';
import { useT } from '../i18n/I18nProvider';

/** What the notice says and what its button does. */
type FilteredNoticeProps = {
  /** The post's short label, e.g. "a3"; '' for a line that has none. */
  readonly label: string;
  /** The matching filters' titles or phrases. */
  readonly titles: readonly string[];
  readonly density: 'cards' | 'lines';
  /** Whether the post stands open under the notice. */
  readonly open: boolean;
  readonly onToggle: () => void;
};

/** The `[a3]` of a labelled post; nothing for one without. */
function bracket(label: string): string {
  return label === '' ? '' : `[${label}]`;
}

/** The notice itself: the label, the filters' names and the toggle. */
export function FilteredNotice(props: FilteredNoticeProps): JSX.Element {
  const { label, titles, density, open, onToggle } = props;
  const t = useT();
  const names = titles.join(', ');
  if (density === 'lines') {
    return (
      <button aria-expanded={open} className={styles['line']} onClick={onToggle} type="button">
        {`${bracket(label)} ${t('ui.filtered_notice.line', { titles: names })}`.trim()}
      </button>
    );
  }
  return (
    <div className={styles['card']}>
      <span className={styles['label']}>{bracket(label)}</span>
      <span>{t('ui.filtered_notice.card', { titles: names })}</span>
      <button
        aria-expanded={open}
        aria-label={t(open ? 'ui.filtered_notice.hide_post' : 'ui.filtered_notice.show_post', {
          label,
        })}
        className={styles['toggle']}
        onClick={onToggle}
        type="button"
      >
        {t(open ? 'ui.filtered_notice.hide' : 'ui.filtered_notice.show')}
      </button>
    </div>
  );
}

/** Props of {@link CollapsedPost}: the notice, and how the entry is selected. */
type CollapsedPostProps = Omit<FilteredNoticeProps, 'open'> & {
  readonly fullHandle: string;
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly ref?: Ref<HTMLElement> | undefined;
};

/** The notice has no thread to pop on a double-click and no links of its own. */
const nothing = (): false => false;

/** A post that is nothing but its notice until the reader opens it. */
export function CollapsedPost(props: CollapsedPostProps): JSX.Element {
  const { fullHandle, selected, onSelect, onToggle, ref, ...notice } = props;
  const t = useT();
  return (
    <article
      {...postArticleProps({
        label: notice.label,
        fullHandle,
        selected,
        onSelect,
        onPop: nothing,
        onContentLink: nothing,
        t,
      })}
      className={selected ? styles['selected'] : undefined}
      ref={ref}
    >
      <FilteredNotice
        {...notice}
        onToggle={() => {
          onSelect();
          onToggle();
        }}
        open={false}
      />
    </article>
  );
}
