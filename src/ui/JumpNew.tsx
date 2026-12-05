/**
 * The floating `[↓ 3 new]` button at the bottom edge of a scrollback the reader
 * has scrolled up in (decision 21). It sits outside the log region. Its slot is
 * a polite live region that is always there, so the count is announced once,
 * when the button first appears; later increments stay silent.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import styles from './JumpNew.module.css';
import { useT } from '../i18n/I18nProvider';

/** The count as it was when this mounted, for assistive technology alone. */
function Announcement(props: { readonly count: number }): JSX.Element {
  const t = useT();
  const [first] = useState(props.count);
  return <span className={styles['visuallyHidden']}>{t('views.new_posts', { count: first })}</span>;
}

/** The slot over the bottom of a scrollback; the button while {@link count} is above zero. */
export function JumpNew(props: {
  readonly count: number;
  readonly onJump: () => void;
}): JSX.Element {
  const { count, onJump } = props;
  const t = useT();
  return (
    <div aria-live="polite" className={styles['slot']}>
      {count === 0 ? null : (
        <>
          <Announcement count={count} />
          <button
            aria-label={t('views.jump_new', { count })}
            aria-live="off"
            className={styles['button']}
            onClick={onJump}
            type="button"
          >
            [↓ {t('views.new_divider', { count })}]
          </button>
        </>
      )}
    </div>
  );
}
