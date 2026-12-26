/** An entry of pdfkit 0.21.0 that `@types/pdfkit` does not know yet. */
declare module 'pdfkit/output' {
  /** Call it before the document is written. The promise ends after `document.end()`. */
  export const toBytes: (document: PDFKit.PDFDocument) => Promise<Uint8Array<ArrayBuffer>>;
}
