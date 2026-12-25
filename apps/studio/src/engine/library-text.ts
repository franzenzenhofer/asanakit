/**
 * The file of a bundled asana, as it is written. The library is loaded by the first question and not before, because a
 * page that only opens the teacher's own work needs none of it.
 */
export const libraryText = async (id: string): Promise<string | undefined> => {
  const { files } = await import('@franzenzenhofer/asanakit-library');
  return files.find(({ path }) => path.endsWith(`/${id}.pose.yaml`))?.text;
};
