/**
 * The one place asanakit touches Rapier. Its script carries the WASM inside,
 * so it is loaded with the first figure to settle, not with this package:
 * who imports the package but never settles does not pay for it.
 */
import type { RapierApi } from './rapier-types.js';

// The single cast at the boundary: rapier's own d.ts degrades to `any` under
// NodeNext (extensionless internal imports), so we assert our structural
// types instead. See rapier-types.ts.
const load = async (): Promise<RapierApi> => {
  const loaded: unknown = await import('@dimforge/rapier3d-compat');
  const { default: R } = loaded as { default: RapierApi };
  await R.init();
  return R;
};

let ready: Promise<RapierApi> | null = null;

export const rapier = (): Promise<RapierApi> => {
  const current = ready ?? load();
  ready = current;
  return current;
};
