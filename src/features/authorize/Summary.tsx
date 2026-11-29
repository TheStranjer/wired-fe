/**
 * Who is asking and for what (WFE-168, WFE-350): the app's name (the name it
 * registered under when it has one), its website, its site's host and its
 * logo's address as plain text, the account it would act as, and every
 * permission in words. Nothing the app supplies is loaded or rendered as
 * markup, so the logo is never fetched.
 */
import type { JSX } from 'react';

import styles from './AuthorizeBox.module.css';
import { describeScope } from './scopeWords';
import type { AuthorizeInfo } from '../../api/endpoints/authorize';
import { useT } from '../../i18n/I18nProvider';
import { webUrl } from '../../lib/webUrl';

/** The host of the http(s) address {@link value}, or null when it is absent or not one. */
function hostOf(value: string | null): string | null {
  const url = value === null ? null : webUrl(value);
  return url === null ? null : new URL(url).host;
}

/** The app's address-like fields, as the lines to show: website, site host, logo. */
function Links(props: { readonly app: AuthorizeInfo['app'] }): JSX.Element {
  const { app } = props;
  const t = useT();
  const website = app.website === null ? null : webUrl(app.website);
  const host = hostOf(app.clientUri);
  const logo = app.logoUri === null ? null : webUrl(app.logoUri);
  return (
    <>
      {website === null ? null : (
        <p className={styles['line']}>{t('features.authorize.website', { website })}</p>
      )}
      {host === null ? null : (
        <p className={styles['line']}>{t('features.authorize.client_site', { host })}</p>
      )}
      {logo === null ? null : (
        <p className={styles['line']}>{t('features.authorize.logo', { logo })}</p>
      )}
    </>
  );
}

/** Who is asking, as {@link props}.handle, and for what. */
export function Summary(props: {
  readonly info: AuthorizeInfo;
  readonly handle: string;
}): JSX.Element {
  const { info } = props;
  const t = useT();
  const name = info.app.clientName ?? info.app.name;
  return (
    <>
      <h2 className={styles['title']}>{t('features.authorize.title', { name })}</h2>
      <Links app={info.app} />
      <p className={styles['line']}>
        {t('features.authorize.as_handle', { handle: props.handle })}
      </p>
      <ul className={styles['scopes']}>
        {info.scopes.map((scope) => (
          <li key={scope}>{describeScope(scope)}</li>
        ))}
      </ul>
    </>
  );
}
