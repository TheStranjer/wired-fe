/**
 * The whois block's `⋯` menu (decision 26), whose one row reports the
 * account. Purely presentational: the profile window supplies the handler.
 */
import type { JSX } from 'react';

import { MenuButton } from './MenuButton';
import { useT } from '../i18n/I18nProvider';

/** The profile's menu for the account named {@link handle}. */
export function ProfileMenu(props: {
  readonly handle: string;
  readonly onReport: () => void;
}): JSX.Element {
  const { handle, onReport } = props;
  const t = useT();
  return (
    <MenuButton
      glyph="⋯"
      items={[{ id: 'report', label: t('ui.whois_block.report', { handle }) }]}
      label={t('ui.whois_block.menu', { handle })}
      onSelect={onReport}
    />
  );
}
