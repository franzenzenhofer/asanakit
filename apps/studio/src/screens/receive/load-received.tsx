import type { HashedPose } from '../../engine/library.js';
import type * as receiving from '../../engine/received.js';
import { readSheet } from '../../engine/sheet-reading.js';
import type { Source } from '../../engine/work.js';
import { decide, type Decision, type Incoming, type Item } from '../../remix/import.js';
import type { LinkReading } from '../../share/codec.js';
import { StoreError } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import { canOpen, notLoadedIn, type OpenSheet } from '../sheet/load-sheet.js';
import type { Refusal } from './words.js';
import { withLibrary } from './with-library.js';

/** What came, read and looked up. Nothing of it is stored. */
export type Arrival = { readonly refused: Refusal } | Arrived;

export interface Arrived extends Item {
  readonly shown: { readonly sheet: OpenSheet } | { readonly asana: HashedPose };
}

type Reading = Extract<LinkReading, { readonly text: string }>;

export const loadReceiving = (): Promise<typeof receiving> => withLibrary(() => import('../../engine/received.js'));

/** A store that cannot be used keeps nobody from looking: the command that needs it says why it fails. */
const decideFor = async (id: string, incoming: Incoming): Promise<Decision> => {
  const { kind } = incoming;
  const { libraryHash } = await loadReceiving();
  const own = await answerFrom(async () => (await objectStore()).read(kind, id));
  const library = await libraryHash({ kind, id });
  if ('fault' in own) return decide(incoming, { own: own.fault.code === 'unreadable' ? own.fault.object : undefined, library });
  return decide(incoming, { own: own.value, library });
};

const openSheet = async (source: Source): Promise<OpenSheet> => {
  const reading = await readSheet(source);
  return { origin: 'received', source, reading, hasParent: reading.from !== undefined && await canOpen(reading.from.id) };
};

/** What is shown stays the same, whatever changes in the store, unless a drawing did not come. */
const isWhole = (shown: Arrived['shown']): boolean => 'asana' in shown || notLoadedIn(shown.sheet.reading).length === 0;

/** Without https there are no hashes, and nothing can be compared or drawn. */
export const refuseInsecurePage = (): void => {
  if (!isSecureContext) throw new StoreError({ code: 'insecure-page' });
};

const show = async ({ document }: Reading, received: receiving.Received): Promise<Arrived['shown']> => {
  if (document.kind === 'sheet') return { sheet: await openSheet(received.source) };
  const { receivedPose } = await loadReceiving();
  return { asana: await receivedPose(received) };
};

/** Reads what came, and looks again at what the device has whenever that changes. */
export const arrivalLoader = (read: () => Promise<LinkReading>): (() => Promise<Arrival>) => {
  let last: Arrived | undefined;
  return async () => {
    const reading = await read();
    if ('fault' in reading) return { refused: reading.fault };
    refuseInsecurePage();
    const { receive } = await loadReceiving();
    const received = await receive(reading.text);
    if ('fault' in received) return { refused: received.fault };
    const { kind, id, name } = reading.document;
    const shown = last !== undefined && isWhole(last.shown) ? last.shown : await show(reading, received);
    const incoming: Incoming = { kind, ...received, earlierHashes: [], from: 'somebody', origin: 'received' };
    last = { kind, id, name, incoming, shown, decision: await decideFor(id, incoming) };
    return last;
  };
};
