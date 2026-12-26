import { describe, expect, it } from 'vitest';
import { createCache, type Cache } from './cache.js';

const pictureOf = (length: number): string => 'x'.repeat(length);

const cacheOf = (room: number): Cache<string> => createCache(room, (picture) => picture.length);

describe('the cache', () => {
  it('draws a picture once and gives the same one again', () => {
    const cache = cacheOf(100);
    const first = cache.get('a', () => pictureOf(10));
    const again = cache.get('a', () => {
      throw new Error('drawn twice');
    });
    expect(again).toBe(first);
  });

  it('forgets what was not asked for the longest time, and only as much as it must', () => {
    const cache = cacheOf(30);
    const drawn: string[] = [];
    const ask = (key: string): void => {
      cache.get(key, () => {
        drawn.push(key);
        return pictureOf(10);
      });
    };
    ['a', 'b', 'c', 'a', 'd'].forEach(ask);
    expect(drawn).toEqual(['a', 'b', 'c', 'd']);
    ['c', 'a', 'd'].forEach(ask);
    expect(drawn).toEqual(['a', 'b', 'c', 'd']);
    ask('b');
    expect(drawn).toEqual(['a', 'b', 'c', 'd', 'b']);
  });

  it('gives a picture that is larger than its whole room, and does not keep it', () => {
    const cache = cacheOf(30);
    const drawn: string[] = [];
    const ask = (key: string, length: number): number =>
      cache.get(key, () => {
        drawn.push(key);
        return pictureOf(length);
      }).length;
    ask('small', 10);
    expect(ask('huge', 31)).toBe(31);
    ask('small', 10);
    ask('huge', 31);
    expect(drawn).toEqual(['small', 'huge', 'huge']);
  });
});
