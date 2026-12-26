import { StoreError } from '../../store/faults.js';

/** For code that reads what came: it is loaded by the first screen that needs it, and that needs a connection. */
export const withLibrary = async <Loaded>(load: () => Promise<Loaded>): Promise<Loaded> => {
  try {
    return await load();
  } catch (cause) {
    throw new StoreError({ code: 'library-failed', reason: String(cause) }, { cause });
  }
};
