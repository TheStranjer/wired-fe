/**
 * The argument choices of `/set` (WFE-483, decision 6): `/set ` lists every
 * setting and `openIn.<kind>`, each with its description and, as a tooltip, its
 * current value and the words it takes; `/set <key> ` lists those words, each
 * described, the current one marked. A free-form knob (an age) offers nothing.
 * The per-value descriptions are the `valueDocs` of ../state/settingKeys.
 */

import { BOOLEAN_MEANINGS, BOOLEAN_WORDS } from './booleanWords';
import type { ArgumentChoice, ChoiceContext } from './choiceTypes';
import { DEFAULT_WORD, PREFIX } from './setPlacement';
import { valueWord, wordsFor } from './setWords';
import { t } from '../i18n/translate';
import { PLACEABLE_KINDS, PLACEMENTS, isPlaceableKind } from '../state/placement';
import { type EnumSettingKey, SETTING_KEYS, type SettingKey } from '../state/settingKeys';
import { PLACEMENT_DOCS, type ValueDoc } from '../state/settingValueDocs';
import type { WindowKind } from '../windows/model';

/** The setting whose placement `openIn.<kind>` overrides. */
const DEFAULT_KEY = 'openIn';

/** The tooltip of the setting {@link meta}: its current value and what it takes. */
function keyDetail(context: ChoiceContext, meta: SettingKey): string {
  const current = valueWord(context.state.settings, meta.key);
  if (meta.kind === 'age') {
    return t('commands.defs.set.choices.detail_age', { current });
  }
  const words =
    meta.kind === 'enum' ? wordsFor(context.capabilities, meta).join('|') : BOOLEAN_WORDS;
  return t('commands.defs.set.choices.detail_words', { current, words });
}

/** The choice for `openIn.`{@link kind}: where that kind of window opens, and what it is now. */
function kindChoice(context: ChoiceContext, kind: WindowKind): ArgumentChoice {
  const own = context.state.settings.openInByKind[kind];
  return {
    word: `${PREFIX}${kind}`,
    description: t('commands.defs.set.choices.open_in_kind_description', { kind }),
    detail: t('commands.defs.set.choices.open_in_kind_detail', {
      current: own ?? DEFAULT_WORD,
      words: [...PLACEMENTS, DEFAULT_WORD].join('|'),
      kind,
      key: DEFAULT_KEY,
    }),
  };
}

/** Every key `/set` takes first: the listed settings, then `openIn.<kind>` for each kind. */
function keyChoices(context: ChoiceContext): readonly ArgumentChoice[] {
  const settings = SETTING_KEYS.map((meta) => ({
    word: meta.key,
    description: meta.description,
    detail: keyDetail(context, meta),
  }));
  return [...settings, ...PLACEABLE_KINDS.map((kind) => kindChoice(context, kind))];
}

/** The choice {@link word} described by {@link doc}, its description marked when it is the current value. */
function valueChoice(word: string, doc: ValueDoc, isCurrent: boolean): ArgumentChoice {
  const { detail } = doc;
  const description = isCurrent
    ? t('commands.defs.set.choices.current', { description: doc.description })
    : doc.description;
  return detail === undefined ? { word, description } : { word, description, detail };
}

/** The words of the enum knob {@link meta}, each by its own doc. */
function enumChoices(context: ChoiceContext, meta: EnumSettingKey): readonly ArgumentChoice[] {
  const words = wordsFor(context.capabilities, meta);
  const current = valueWord(context.state.settings, meta.key);
  return Object.entries(meta.valueDocs)
    .filter(([word]) => words.includes(word))
    .map(([word, doc]) => valueChoice(word, doc, word === current));
}

/** The words a switch takes, each saying which way it turns; {@link current} is `on` or `off`. */
function booleanChoices(current: string): readonly ArgumentChoice[] {
  return [...BOOLEAN_MEANINGS].map(([word, meaning]) => {
    const description = t(
      meaning ? 'commands.defs.set.choices.on' : 'commands.defs.set.choices.off',
    );
    return valueChoice(word, { description }, word === current);
  });
}

/** The words of `openIn.`{@link kind}: every placement, or `default` to take the choice back. */
function kindValueChoices(context: ChoiceContext, kind: string): readonly ArgumentChoice[] {
  if (!isPlaceableKind(kind)) {
    return [];
  }
  const own = context.state.settings.openInByKind[kind];
  const key = DEFAULT_KEY;
  const back: ValueDoc = {
    description: t('commands.defs.set.choices.default_description', { key }),
    detail: t('commands.defs.set.choices.default_detail', { key }),
  };
  return [
    ...PLACEMENTS.map((word) => valueChoice(word, PLACEMENT_DOCS[word], word === own)),
    valueChoice(DEFAULT_WORD, back, own === undefined),
  ];
}

/** The words the setting named {@link key} takes. */
function valueChoices(context: ChoiceContext, key: string): readonly ArgumentChoice[] {
  if (key.startsWith(PREFIX)) {
    return kindValueChoices(context, key.slice(PREFIX.length));
  }
  const meta = SETTING_KEYS.find((entry) => entry.key === key);
  if (meta?.kind === 'enum') {
    return enumChoices(context, meta);
  }
  if (meta?.kind === 'boolean') {
    return booleanChoices(valueWord(context.state.settings, meta.key));
  }
  return [];
}

/** What `/set` takes once the arguments {@link given} are typed: a key, then that key's words, then nothing. */
export function setChoices(
  given: readonly string[],
  context: ChoiceContext,
): readonly ArgumentChoice[] {
  const [key, ...rest] = given;
  if (key === undefined) {
    return keyChoices(context);
  }
  return rest.length === 0 ? valueChoices(context, key) : [];
}
