/** The document of pdfkit, without what makes two files with the same pages different. */
import { zlibSync } from 'fflate';
import PDFDocument from 'pdfkit';

/** An object of the file, as pdfkit 0.21.0 has it. Its types do not name these fields, so its version is pinned. */
interface FileObject {
  readonly data: Record<string, unknown>;
  buffer: Uint8Array[];
  finalize(): void;
}

const joined = (pieces: readonly Uint8Array[]): Uint8Array => {
  const all = new Uint8Array(pieces.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.length;
  }
  return all;
};

/**
 * Left alone, pdfkit compresses with the zlib of Node where there is one and with fflate in a browser, and the two give different
 * bytes. Here it is fflate everywhere. The file has no date, and its id is made of the title and nothing by chance.
 */
export class SameBytesDocument extends PDFDocument {
  constructor(title: string) {
    super({
      autoFirstPage: false,
      // Without it pdfkit begins with Helvetica, which its build for browsers does not have.
      font: '',
      compress: false,
      displayTitle: true,
      // The words that asanakit prints of its own are English. The format has no field for the language of the others.
      lang: 'en',
      pdfVersion: '1.7',
      info: { Title: title, Creator: 'asanakit', CreationDate: new Date(0) },
    });
    // The id is made of it, and pdfkit would take the clock. As a date in the file it would be wrong.
    delete this.info.CreationDate;
  }

  /**
   * pdfkit calls it at the end, to write title and date a second time, as XMP. It cannot do that without a date. Only the archive
   * formats of PDF ask for XMP, and the title stands in the file already.
   */
  override endMetadata(): void {}

  override ref(data: object): ReturnType<PDFKit.PDFDocument['ref']> {
    const reference = super.ref(data);
    const object = reference as unknown as FileObject;
    const finalize = object.finalize.bind(object);
    object.finalize = (): void => {
      if (object.buffer.length > 0) {
        object.buffer = [zlibSync(joined(object.buffer))];
        object.data['Filter'] = 'FlateDecode';
      }
      finalize();
    };
    return reference;
  }
}
