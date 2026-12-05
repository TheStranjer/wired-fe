import { describe, expect, it } from 'vitest';

import { createPlaceStore } from './readingPlaces';
import { createStore } from './store';
import { memoryBackend } from '../test/memoryBackend';

const ACCOUNT = 'https://wired.example#1';

describe(createPlaceStore, () => {
  it('keeps one place per account and timeline', () => {
    const places = createPlaceStore(createStore('places', memoryBackend()));

    places.set(ACCOUNT, 'home', '10');
    places.set(ACCOUNT, 'notifications', '20');

    expect(places.get(ACCOUNT, 'home')).toBe('10');
    expect(places.get(ACCOUNT, 'notifications')).toBe('20');
    expect(places.get('https://other.example#1', 'home')).toBeUndefined();
  });

  it('reads an invalid stored value as no place', () => {
    const store = createStore('places', memoryBackend());
    store.set(`home:${ACCOUNT}`, 7);

    expect(createPlaceStore(store).get(ACCOUNT, 'home')).toBeUndefined();
  });

  it('keeps one place per feed, and reads an invalid one as none', () => {
    const store = createStore('places', memoryBackend());
    const places = createPlaceStore(store);
    const place = { id: '10', accountKey: ACCOUNT, source: 'local', at: 5 };

    places.setFeed('f1', place);
    store.set('feed:f2', { id: '10' });

    expect(places.getFeed('f1')).toStrictEqual(place);
    expect(places.getFeed('f2')).toBeUndefined();
  });

  it('keeps the dismissed marker version of each account', () => {
    const store = createStore('places', memoryBackend());

    createPlaceStore(store).dismiss(ACCOUNT, 7);

    expect(createPlaceStore(store).dismissed(ACCOUNT)).toBe(7);
    expect(createPlaceStore(store).dismissed('https://other.example#1')).toBeUndefined();
  });

  it('reads an invalid stored version as none dismissed', () => {
    const store = createStore('places', memoryBackend());
    store.set(`dismissed:${ACCOUNT}`, 'seven');

    expect(createPlaceStore(store).dismissed(ACCOUNT)).toBeUndefined();
  });

  it('persists in localStorage by default, under its own namespace', () => {
    createPlaceStore().set(ACCOUNT, 'home', '11');

    expect(createPlaceStore().get(ACCOUNT, 'home')).toBe('11');
    expect(localStorage.getItem(`wired:v1:places:home:${ACCOUNT}`)).toBe('"11"');

    localStorage.clear();
  });
});
