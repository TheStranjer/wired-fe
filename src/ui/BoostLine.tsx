/**
 * The dim line above a boosted post naming who boosted it:
 * `⟳ <bob> boosted`. Purely presentational, like the rest of the row;
 * `views/postView` decides when there is a booster to name. Boost metadata
 * is dimmed like the row's label.
 */
import type { JSX } from 'react';

import styles from './BoostLine.module.css';
import { Nick } from './Nick';
import { useT } from '../i18n/I18nProvider';
import type { ClickModifiers } from '../lib/clickModifiers';

/** Props of {@link BoostLine}: who boosted the post below it. */
export type BoostLineProps = {
  /** The booster, in the nick's two handle forms. */
  readonly boostedBy: {
    readonly handle: string;
    readonly fullHandle: string;
  };
  /** Called with the click when the booster's nick is clicked; omit to leave it plain. */
  readonly onSelectBooster?: ((click: ClickModifiers) => void) | undefined;
};

/** Who boosted the post, in their own dim line above it. */
export function BoostLine(props: BoostLineProps): JSX.Element {
  const { handle, fullHandle } = props.boostedBy;
  const t = useT();
  return (
    <div className={styles['boost']}>
      <span aria-hidden="true">{'⟳ '}</span>
      <Nick
        handle={handle}
        fullHandle={fullHandle}
        self={false}
        {...(props.onSelectBooster === undefined ? {} : { onSelect: props.onSelectBooster })}
      />
      {` ${t('ui.boost_line.boosted')}`}
    </div>
  );
}
