interface Limits {
  readonly min: number;
  readonly max: number;
}

/** The degrees that somebody typed, as near as the limits let them. Undefined when it is no number. */
export const readDegrees = (text: string, { min, max }: Limits): number | undefined => {
  const degrees = text.trim() === '' ? Number.NaN : Number(text);
  return Number.isFinite(degrees) ? Math.min(max, Math.max(min, degrees)) : undefined;
};
