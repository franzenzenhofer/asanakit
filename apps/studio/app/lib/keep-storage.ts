/** The part of `navigator.storage` used here; older browsers and pages without https have none. */
interface PersistentStorage {
  persist(): Promise<boolean>;
}

/**
 * Browsers may clear a site's storage when space runs low, unless the site asked
 * them not to. Ask right after a save: then there is something to protect, and a
 * browser that shows a question shows it at a moment that explains itself.
 * The answer changes nothing in the app, so a missing or failing API is harmless.
 */
export const askToKeepStorage = async (storage: PersistentStorage | undefined): Promise<boolean> => {
  try {
    return (await storage?.persist()) ?? false;
  } catch {
    return false;
  }
};
