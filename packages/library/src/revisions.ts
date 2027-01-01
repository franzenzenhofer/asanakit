/**
 * Where a version of a pose lies. Every version of the present format that was published stays, so a sheet that says the hash of a pose
 * gets the drawing it was made with. For a browser and for Node: the Studio serves the same folder.
 */

const HASH = /^sha256:([0-9a-f]{64})$/;

/**
 * The path of the version with this content hash, below the folder of the package and below the address of the Studio.
 * The file holds the whole pose as JSON, which is YAML too. Its SHA-256 is the hash.
 */
export const revisionPath = (hash: string): string => {
  const digits = HASH.exec(hash)?.[1];
  if (digits === undefined) throw new Error(`${JSON.stringify(hash)} is no content hash`);
  return `revisions/${digits}.pose.json`;
};
