/** How old the last backup is, and whether it is time for the next one. */
import type { ContentHash } from '../engine/documents.js';
import type { ObjectRef, StoredObject } from './record.js';

/** The last backup this device knows of, made here or imported: its day as `2026-12-25`, and which content each object has in the file. */
export interface Backup {
  readonly date: string;
  readonly hashes: ReadonlyMap<string, ContentHash>;
}

export interface BackupState {
  /** Since the last backup. Without one it is missing. */
  readonly days?: number;
  /** How many objects are not in the backup as they are now. What was deleted since is none of them: the file still has it. */
  readonly changed: number;
  readonly isDue: boolean;
}

/** A reminder comes after so many changed objects, or so many days. */
const DUE = { changed: 10, days: 30 };

const DAY = 86_400_000;

const startOfDay = (time: Date): number => new Date(time.getFullYear(), time.getMonth(), time.getDate()).getTime();

/** Rounded, because a day of the clock change has 23 or 25 hours. */
export const daysBetween = (then: Date, now: Date): number => Math.round((startOfDay(now) - startOfDay(then)) / DAY);

/** The day on the clock of this device, as a file of the format has it. */
export const dayOf = (time: Date): string =>
  [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((part) => String(part).padStart(2, '0')).join('-');

const keyOf = ({ kind, id }: ObjectRef): string => `${kind} ${id}`;

export const backupOf = (date: string, objects: readonly (ObjectRef & { readonly hash: ContentHash })[]): Backup =>
  ({ date, hashes: new Map(objects.map((object) => [keyOf(object), object.hash])) });

/** Without a backup, the days count from the oldest object. */
const daysWaited = (objects: readonly StoredObject[], now: Date): number =>
  Math.max(0, ...objects.map(({ createdAt }) => daysBetween(new Date(createdAt), now)));

/** Another device may have made the file, on a day that this clock has not reached. That is today. */
const daysSince = ({ date }: Backup, now: Date): number => Math.max(0, daysBetween(new Date(`${date}T12:00:00`), now));

export const backupState = (objects: readonly StoredObject[], last: Backup | undefined, now: Date): BackupState => {
  const changed = objects.filter((object) => last?.hashes.get(keyOf(object)) !== object.hash).length;
  const days = last === undefined ? daysWaited(objects, now) : daysSince(last, now);
  return { ...(last === undefined ? {} : { days }), changed, isDue: changed >= DUE.changed || days >= DUE.days };
};
