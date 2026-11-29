/**
 * The translated name of a verification emoji (WFE-399). The Olm machine names
 * each of the 64 emoji of the short authentication string in English, as the
 * spec's list does; the catalog (`features.verification.emoji.*`) holds the
 * names in every language. A name the catalog does not know is shown as it came.
 */

import type { MessageKey, Translate } from '../../i18n/messages';

/** The catalog key of each emoji name, by its lowercase English name. */
const KEYS: Readonly<Record<string, MessageKey | undefined>> = {
  aeroplane: 'features.verification.emoji.aeroplane',
  anchor: 'features.verification.emoji.anchor',
  apple: 'features.verification.emoji.apple',
  ball: 'features.verification.emoji.ball',
  banana: 'features.verification.emoji.banana',
  bell: 'features.verification.emoji.bell',
  bicycle: 'features.verification.emoji.bicycle',
  book: 'features.verification.emoji.book',
  butterfly: 'features.verification.emoji.butterfly',
  cactus: 'features.verification.emoji.cactus',
  cake: 'features.verification.emoji.cake',
  cat: 'features.verification.emoji.cat',
  clock: 'features.verification.emoji.clock',
  cloud: 'features.verification.emoji.cloud',
  corn: 'features.verification.emoji.corn',
  dog: 'features.verification.emoji.dog',
  elephant: 'features.verification.emoji.elephant',
  fire: 'features.verification.emoji.fire',
  fish: 'features.verification.emoji.fish',
  flag: 'features.verification.emoji.flag',
  flower: 'features.verification.emoji.flower',
  folder: 'features.verification.emoji.folder',
  gift: 'features.verification.emoji.gift',
  glasses: 'features.verification.emoji.glasses',
  globe: 'features.verification.emoji.globe',
  guitar: 'features.verification.emoji.guitar',
  hammer: 'features.verification.emoji.hammer',
  hat: 'features.verification.emoji.hat',
  headphones: 'features.verification.emoji.headphones',
  heart: 'features.verification.emoji.heart',
  horse: 'features.verification.emoji.horse',
  hourglass: 'features.verification.emoji.hourglass',
  key: 'features.verification.emoji.key',
  'light bulb': 'features.verification.emoji.light_bulb',
  lion: 'features.verification.emoji.lion',
  lock: 'features.verification.emoji.lock',
  moon: 'features.verification.emoji.moon',
  mushroom: 'features.verification.emoji.mushroom',
  octopus: 'features.verification.emoji.octopus',
  panda: 'features.verification.emoji.panda',
  paperclip: 'features.verification.emoji.paperclip',
  pencil: 'features.verification.emoji.pencil',
  penguin: 'features.verification.emoji.penguin',
  pig: 'features.verification.emoji.pig',
  pin: 'features.verification.emoji.pin',
  pizza: 'features.verification.emoji.pizza',
  rabbit: 'features.verification.emoji.rabbit',
  robot: 'features.verification.emoji.robot',
  rocket: 'features.verification.emoji.rocket',
  rooster: 'features.verification.emoji.rooster',
  santa: 'features.verification.emoji.santa',
  scissors: 'features.verification.emoji.scissors',
  smiley: 'features.verification.emoji.smiley',
  spanner: 'features.verification.emoji.spanner',
  strawberry: 'features.verification.emoji.strawberry',
  telephone: 'features.verification.emoji.telephone',
  'thumbs up': 'features.verification.emoji.thumbs_up',
  train: 'features.verification.emoji.train',
  tree: 'features.verification.emoji.tree',
  trophy: 'features.verification.emoji.trophy',
  trumpet: 'features.verification.emoji.trumpet',
  turtle: 'features.verification.emoji.turtle',
  umbrella: 'features.verification.emoji.umbrella',
  unicorn: 'features.verification.emoji.unicorn',
};

/** The name of the emoji the machine called {@link description}, in the language of {@link t}. */
export function emojiName(t: Translate, description: string): string {
  const key = KEYS[description.toLowerCase()];
  return key === undefined ? description : t(key);
}
