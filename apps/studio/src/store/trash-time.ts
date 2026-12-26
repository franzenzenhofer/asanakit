const DAY = 86_400_000;

/** How many days a deleted object can be restored. */
export const KEPT_DAYS = 30;

/** The same in milliseconds. */
export const KEPT_FOR = KEPT_DAYS * DAY;

/** The days that are left, a day that has begun counted whole. Both times in milliseconds. */
export const daysLeft = (deletedAt: number, now: number): number =>
  Math.min(KEPT_DAYS, Math.max(0, Math.ceil((deletedAt + KEPT_FOR - now) / DAY)));
