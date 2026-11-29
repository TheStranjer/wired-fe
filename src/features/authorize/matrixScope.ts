/**
 * Matrix scopes in plain words (WFE-350): `urn:matrix:client:api:*` is the
 * whole client API, `urn:matrix:client:device:<id>` names the device the
 * token belongs to, and the older `org.matrix.msc2967.` spellings mean the
 * same. Any other `urn:matrix:` scope, and a device scope whose id is not a
 * valid Matrix device id, is listed as it came; nothing is hidden. The device
 * id only ever reaches the page as text. Pure.
 */

import { t } from '../../i18n/translate';

/** A client scope in either spelling: the whole api, or a device with whatever id follows. */
const CLIENT_SCOPE = /^urn:matrix:(?:org\.matrix\.msc2967\.)?client:(?:(api:\*)|device:(.*))$/su;

/** A device id: 1 to 255 characters of letters, digits and `.`, `_`, `~`, `-`. */
const DEVICE_ID = /^[A-Za-z0-9._~-]{1,255}$/u;

/** The scope as a line of plain words, or null when it is not a `urn:matrix:` scope. */
export function describeMatrixScope(scope: string): string | null {
  if (!scope.startsWith('urn:matrix:')) {
    return null;
  }
  const [, api, device = ''] = CLIENT_SCOPE.exec(scope) ?? [];
  if (api !== undefined) {
    return t('features.authorize.scope_matrix_api', { scope });
  }
  return DEVICE_ID.test(device)
    ? t('features.authorize.scope_matrix_device', { device, scope })
    : t('features.authorize.scope_matrix_other', { scope });
}
