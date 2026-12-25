export interface Limits {
  readonly min: number;
  readonly max: number;
  /** What one tap adds or takes away. */
  readonly step: number;
}

const within = (amount: number, { min, max }: Limits): number => Math.min(max, Math.max(min, amount));

export const stepAmount = (amount: number, direction: 'less' | 'more', limits: Limits): number =>
  within(direction === 'more' ? amount + limits.step : amount - limits.step, limits);

/** The whole number somebody typed, or undefined when it is none. */
export const readAmount = (text: string, limits: Limits): number | undefined =>
  /^\s*\d+\s*$/.test(text) ? within(Number(text), limits) : undefined;
