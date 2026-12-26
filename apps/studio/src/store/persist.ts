let isAsked = false;

/**
 * Asks the browser not to delete this storage when the device runs out of room. It comes with the first object of a visit and
 * not at the start of the page: some browsers ask the teacher, who then knows what for, and others decide by how much the
 * site is used. No is an answer, too. Nothing changes with it but how safe the work is, and My work shows the age of the backup.
 */
export const keepStorage = async (): Promise<void> => {
  if (isAsked) return;
  isAsked = true;
  try {
    if (!await navigator.storage.persisted()) await navigator.storage.persist();
  } catch (error) {
    // The object is stored already, so nobody has to do anything about it.
    console.error('asanakit Studio: the browser was not asked to keep the storage.', error);
  }
};
