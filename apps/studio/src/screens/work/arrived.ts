import type { Source } from '../../engine/work.js';
import { StoreError } from '../../store/faults.js';

const START = 'shared-';
const LENGTH = 16;

/**
 * Something that came by a link or a file and that nobody has stored gets an address of this tab, by its hash: with that it is edited
 * like everything else, also after the page was loaded again, and nothing of it is in My work before the first change.
 */
export const rememberArrived = ({ text, base, bases }: Source, hash: string): string => {
  const id = `${START}${hash.replace(/^.*:/, '').slice(0, LENGTH)}`;
  try {
    sessionStorage.setItem(id, JSON.stringify({ text, base, bases }));
  } catch (error) {
    throw new StoreError({ code: 'storage-failed', reason: String(error) }, { cause: error });
  }
  return id;
};

/** What has this address in this tab. */
export const arrivedAt = (id: string): Source | undefined => {
  const kept = id.startsWith(START) ? sessionStorage.getItem(id) : null;
  return kept === null ? undefined : JSON.parse(kept) as Source;
};
