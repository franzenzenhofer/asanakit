export interface SavedFile {
  readonly name: string;
  readonly content: Blob;
}

/** Safari reads the file only after the click, and a large one takes a while. In milliseconds. */
const KEPT = 60_000;

/** Hands a file to the browser, which puts it among the downloads or asks where. Nobody tells the page what came of it. */
export const saveFile = ({ name, content }: SavedFile): void => {
  const address = URL.createObjectURL(content);
  Object.assign(document.createElement('a'), { href: address, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(address), KEPT);
};
