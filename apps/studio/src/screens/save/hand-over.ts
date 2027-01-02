/** What a page has done and the next one says: a Save in the editor ends on the page of the asana, and its Undo in the editor. */
import type { SavePlan } from '../../remix/save.js';
import type { KnownRoute } from '../../router.js';

export interface Done {
  readonly plan: SavePlan;
  /** What the store has answered. */
  readonly stored: readonly unknown[];
  /** The editor that it was done in. Undo leads back there when the asana was made by this Save. */
  readonly editor?: KnownRoute;
}

type Deed = Done | 'undone';

let waiting: { readonly address: string; readonly deed: Deed } | undefined;

/** `address` is the one of the page that says it. */
export const handOver = (address: string, deed: Deed): void => { waiting = { address, deed }; };

/** Only once, and only for the page that it was meant for. */
export const takeOver = (address: string): Deed | undefined => {
  const given = waiting?.address === address ? waiting.deed : undefined;
  waiting = undefined;
  return given;
};
