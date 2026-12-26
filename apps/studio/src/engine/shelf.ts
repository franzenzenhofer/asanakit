import {
  applyVariation, completePose, isVariation, parseAnyPose, parseSheet,
  type AnyPose, type LibraryFile, type PoseLibrary, type PoseSpec, type SheetSpec, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';

/** The asanas and sheets of a set of files that were checked as a whole before. */
export interface Shelf extends PoseLibrary {
  /** A sheet as its file says it. It only names its asanas. */
  readonly sheetAsWritten: (id: string) => SheetSpec | undefined;
}

/** The file of an asana is called by its id. */
const poseFile = (files: readonly LibraryFile[], id: string): LibraryFile | undefined => files.find(({ path }) => path.endsWith(`/${id}.pose.yaml`));

const shelfOf = <Pose>(find: (id: string) => Pose | undefined): Pick<ReadonlyMap<string, Pose>, 'has' | 'get'> => {
  const known = new Map<string, Pose | undefined>();
  const get = (id: string): Pose | undefined => {
    if (!known.has(id)) known.set(id, find(id));
    return known.get(id);
  };
  return { get, has: (id) => get(id) !== undefined };
};

const withBase = (variation: VariationSpec, base: AnyPose | undefined): PoseSpec => {
  if (base === undefined || isVariation(base)) throw new Error(`the base "${variation.extends.id}" of "${variation.id}" is not among the files`);
  return completePose(applyVariation(base, variation));
};

/**
 * Reads each file when somebody asks for it, and once. A sheet needs a dozen asanas, and reading all of the library takes a
 * phone some seconds.
 */
export const openShelf = (files: readonly LibraryFile[]): Shelf => {
  const posesAsWritten = shelfOf((id): AnyPose | undefined => {
    const file = poseFile(files, id);
    return file === undefined ? undefined : parseAnyPose(file.text, file.path);
  });
  const poses = shelfOf((id): PoseSpec | undefined => {
    const written = posesAsWritten.get(id);
    return written !== undefined && isVariation(written) ? withBase(written, posesAsWritten.get(written.extends.id)) : written;
  });
  let sheets: ReadonlyMap<string, SheetSpec> | undefined;
  // The file of a sheet may have another name than its id. There are few of them, and they are short, so all are read.
  const readSheets = (): ReadonlyMap<string, SheetSpec> => new Map(
    files.filter(({ path }) => path.endsWith('.sheet.yaml')).map(({ text, path }) => parseSheet(text, path)).map((sheet) => [sheet.id, sheet]),
  );
  const sheetAsWritten = (id: string): SheetSpec | undefined => (sheets ??= readSheets()).get(id);
  return { poses, posesAsWritten, sheetAsWritten };
};
