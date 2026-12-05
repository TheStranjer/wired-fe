/**
 * The post language control of a composer or reply box (WFE-467): a menu
 * button showing the code the post will carry (`en▾`), named "Post language:
 * English, en" (the shown text is part of the name, WCAG 2.5.3). It shows the box's own pick, else the default
 * (src/state/postLanguage). A pick stays with the box and becomes the
 * account's default for the rest of the session; "Other…" asks for any
 * two-letter code. This is not the language of WiredFE's own text (`/lang`).
 */

import { type JSX, useState } from 'react';

import { NONE_ID, OTHER_ID, postLanguageItems } from './postLanguageItems';
import { useLocale, useT } from '../i18n/I18nProvider';
import { languageName } from '../i18n/languageLabels';
import type { Translate } from '../i18n/messages';
import { isLanguageCode } from '../lib/languageCode';
import { postLanguageFor } from '../state/postLanguage';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { MenuButton } from '../ui/MenuButton';
import { PromptDialog } from '../ui/PromptDialog';

/** Which box this is, and what it holds. */
export type PostLanguageControlProps = {
  /** The account the post goes out as. */
  readonly accountKey: string | null;
  /** What was picked in this box; absent while nothing was. */
  readonly chosen: string | undefined;
  /** The language of the post being answered, in a reply box. */
  readonly replyTo?: string | null | undefined;
  /** Keep the pick with the box; `''` is "none". */
  readonly onChoose: (language: string) => void;
};

/** The modal that asks for a two-letter code. */
function OtherLanguage(props: {
  readonly onPick: (language: string) => void;
  readonly onClose: () => void;
}): JSX.Element {
  const t = useT();
  return (
    <PromptDialog
      field={t('views.post_language.code_field')}
      onCancel={props.onClose}
      onSubmit={(typed) => {
        props.onPick(typed.trim());
        props.onClose();
      }}
      placeholder={t('views.post_language.placeholder')}
      problem={(typed) => (isLanguageCode(typed.trim()) ? null : t('views.post_language.invalid'))}
      title={t('views.post_language.other_title')}
    />
  );
}

/** Keeps a pick: with the box, and as the account's default for the session. */
function usePick(props: PostLanguageControlProps): (language: string) => void {
  const dispatch = useAppDispatch();
  const { accountKey, onChoose } = props;
  return (language) => {
    onChoose(language);
    if (accountKey !== null) {
      dispatch({ type: 'postLanguagePicked', accountKey, language });
    }
  };
}

/** The button's accessible name, which has to hold the code it shows. */
function buttonName(t: Translate, locale: string, value: string): string {
  return value === ''
    ? t('views.post_language.label', { language: t('views.post_language.none') })
    : t('views.post_language.label_code', { language: languageName(locale, value), code: value });
}

/** The menu button of one box's post language. */
export function PostLanguageControl(props: PostLanguageControlProps): JSX.Element {
  const state = useAppState();
  const t = useT();
  const locale = useLocale();
  const pick = usePick(props);
  const [asking, setAsking] = useState(false);
  const fallback = postLanguageFor(state, props.accountKey, props.replyTo);
  const value = props.chosen ?? fallback;

  return (
    <>
      <MenuButton
        glyph={`${value === '' ? '--' : value}▾`}
        items={postLanguageItems({ fallback, value, locale, t })}
        label={buttonName(t, locale, value)}
        onSelect={(id) => {
          if (id === OTHER_ID) {
            setAsking(true);
          } else {
            pick(id === NONE_ID ? '' : id);
          }
        }}
      />
      {asking ? (
        <OtherLanguage
          onClose={() => {
            setAsking(false);
          }}
          onPick={pick}
        />
      ) : null}
    </>
  );
}
