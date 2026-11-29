/**
 * Tests that the verification window follows the language (WFE-399, decision
 * 19): its lines, its buttons, the name of each emoji and the reason of a
 * cancellation come from the catalog, and every one of the 64 emoji of the
 * spec's list has a name there that the window finds for what the Olm machine
 * calls it.
 */
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { reasonText } from './cancelReason';
import { emojiName } from './emojiName';
import { ACCOUNT_KEY, showVerification } from './windowHarness';
import english from '../../i18n/locales/en.json';
import type { Translate } from '../../i18n/messages';
import { translate } from '../../i18n/translate';
import { clearEntries } from '../../matrix/crypto/verificationStore';
import { sessionFor } from '../../matrix/crypto/verificationTestKit';
import { installFakeLocale } from '../../test/i18n';

/** The spec's names of the 64 emoji, as the machine words them. */
const SPEC_NAMES = [
  'Dog',
  'Cat',
  'Lion',
  'Horse',
  'Unicorn',
  'Pig',
  'Elephant',
  'Rabbit',
  'Panda',
  'Rooster',
  'Penguin',
  'Turtle',
  'Fish',
  'Octopus',
  'Butterfly',
  'Flower',
  'Tree',
  'Cactus',
  'Mushroom',
  'Globe',
  'Moon',
  'Cloud',
  'Fire',
  'Banana',
  'Apple',
  'Strawberry',
  'Corn',
  'Pizza',
  'Cake',
  'Heart',
  'Smiley',
  'Robot',
  'Hat',
  'Glasses',
  'Spanner',
  'Santa',
  'Thumbs Up',
  'Umbrella',
  'Hourglass',
  'Clock',
  'Gift',
  'Light Bulb',
  'Book',
  'Pencil',
  'Paperclip',
  'Scissors',
  'Lock',
  'Key',
  'Hammer',
  'Telephone',
  'Flag',
  'Train',
  'Bicycle',
  'Aeroplane',
  'Rocket',
  'Trophy',
  'Ball',
  'Guitar',
  'Trumpet',
  'Bell',
  'Anchor',
  'Headphones',
  'Folder',
  'Pin',
];

/** The English names of the catalog, which are the translatable ones. */
const CATALOG_NAMES = Object.values(english.features.verification.emoji);

/** The catalog of a fake language that words what the window says. */
const FAKE = {
  features: {
    verification: {
      accept: 'Annehmen',
      emoji: { dog: 'Hund', thumbs_up: 'Daumen hoch' },
      emoji_label: 'Die sieben Emoji',
      emoji_prompt: 'Vergleiche, {user}.',
      match: 'Sie passen',
      reason_timeout: 'Zu spät.',
      requested_device: '{user} will {device} prüfen',
    },
  },
};

describe('the names of the emoji', () => {
  const t: Translate = (key, values) => translate('en', key, values);

  it('are the 64 of the spec, each found in the catalog', () => {
    expect(SPEC_NAMES).toHaveLength(64);
    expect(CATALOG_NAMES).toHaveLength(64);

    for (const name of SPEC_NAMES) {
      expect(CATALOG_NAMES).toContain(emojiName(t, name));
    }
  });

  it('are shown as they came when the catalog does not know them', () => {
    expect(emojiName(t, 'Dragon')).toBe('Dragon');
  });
});

describe('the verification window in another language', () => {
  afterEach(() => {
    clearEntries();
  });

  it('words the request and its button', () => {
    installFakeLocale(FAKE);

    showVerification(sessionFor(ACCOUNT_KEY));

    expect(screen.getByText('@bob:example.org will BOBDEVICE prüfen')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Annehmen' })).toBeVisible();
  });

  it('words the emoji list, its names and its answer', () => {
    installFakeLocale(FAKE);

    showVerification(
      sessionFor(ACCOUNT_KEY, {
        phase: 'showingEmoji',
        emoji: [
          { symbol: '🐶', description: 'Dog' },
          { symbol: '👍', description: 'Thumbs Up' },
        ],
      }),
    );

    const list = screen.getByRole('list', { name: 'Die sieben Emoji' });

    expect(within(list).getByText('Hund')).toBeVisible();
    expect(within(list).getByText('Daumen hoch')).toBeVisible();
    expect(screen.getByText('Vergleiche, @bob:example.org.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sie passen' })).toBeVisible();
  });

  it('words the reason of a cancellation', () => {
    installFakeLocale(FAKE);

    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'cancelled', cancelReason: 'm.timeout' }));

    expect(screen.getByText('Zu spät.')).toBeVisible();
  });
});

describe(reasonText, () => {
  const t: Translate = (key, values) => translate('en', key, values);

  it('words every cancel code of the spec', () => {
    const codes = [
      'm.user',
      'm.timeout',
      'm.unknown_transaction',
      'm.unknown_method',
      'm.unexpected_message',
      'm.key_mismatch',
      'm.user_mismatch',
      'm.invalid_message',
      'm.accepted',
      'm.mismatched_commitment',
      'm.mismatched_sas',
    ];

    for (const code of codes) {
      expect(reasonText(t, code)).not.toContain('was cancelled (');
    }
  });

  it('says a cancellation without a code was cancelled', () => {
    expect(reasonText(t, undefined)).toBe('The verification was cancelled ().');
  });
});
