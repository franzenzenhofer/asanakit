export interface Cache<Value> {
  /** The value under this key. It is made when it is not there. */
  readonly get: (key: string, make: () => Value) => Value;
}

/**
 * Keeps values up to `room` letters. When there is no more room, those go that were not asked for the longest time. It
 * counts letters and not values, because a figure with muscles is longer than one of lines, and a sheet longer than an asana.
 */
export const createCache = <Value>(room: number, lettersOf: (value: Value, key: string) => number): Cache<Value> => {
  // A Map gives its entries back in the order in which they were put in.
  const kept = new Map<string, Value>();
  let used = 0;

  const keep = (key: string, value: Value): void => {
    kept.set(key, value);
    used += lettersOf(value, key);
    kept.forEach((old, oldest) => {
      if (used <= room) return;
      kept.delete(oldest);
      used -= lettersOf(old, oldest);
    });
  };

  const get = (key: string, make: () => Value): Value => {
    const known = kept.get(key);
    if (known === undefined) {
      const value = make();
      if (lettersOf(value, key) <= room) keep(key, value);
      return value;
    }
    kept.delete(key);
    kept.set(key, known);
    return known;
  };

  return { get };
};
