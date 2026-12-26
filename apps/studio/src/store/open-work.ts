type Save = () => Promise<{ readonly saving: 'saved' | 'waiting' | 'failed' }>;

/** The work that is open in this tab, by the call that stores it. */
const open = new Set<Save>();

/** Adds work to what is stored before the page goes. It is taken off when `closed` says so. */
export const addOpenWork = (save: Save, closed: AbortSignal): void => {
  open.add(save);
  closed.addEventListener('abort', () => open.delete(save));
};

/** Stores at once whatever is not stored yet, and tells whether all of it is. */
export const saveOpenWork = async (): Promise<boolean> => {
  const states = await Promise.all([...open].map((save) => save()));
  return states.every(({ saving }) => saving === 'saved');
};
