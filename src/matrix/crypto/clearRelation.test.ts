/** Tests `withClearRelation`: the relation is copied into the clear content once, or left alone. */
import { describe, expect, it } from 'vitest';

import { withClearRelation } from './clearRelation';

const RELATION = { rel_type: 'm.annotation', event_id: '$1', key: '👍' };
const CIPHER = '{"algorithm":"m.megolm.v1.aes-sha2","ciphertext":"X"}';

describe(withClearRelation, () => {
  it('copies the relation of the plain content into the encrypted content', () => {
    const result = withClearRelation(CIPHER, { 'm.relates_to': RELATION });

    expect(JSON.parse(result)).toStrictEqual({
      algorithm: 'm.megolm.v1.aes-sha2',
      ciphertext: 'X',
      'm.relates_to': RELATION,
    });
  });

  it('leaves the text alone when the plain content has no relation', () => {
    expect(withClearRelation(CIPHER, { body: 'hi' })).toBe(CIPHER);
  });

  it('keeps a relation the encrypted content already has', () => {
    const had = '{"ciphertext":"X","m.relates_to":{"rel_type":"m.replace"}}';

    expect(withClearRelation(had, { 'm.relates_to': RELATION })).toBe(had);
  });

  it('leaves encrypted text that is not an object alone', () => {
    expect(withClearRelation('"X"', { 'm.relates_to': RELATION })).toBe('"X"');
  });
});
