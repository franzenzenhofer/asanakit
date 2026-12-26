# What @franzenzenhofer/asanakit-pdf exports

Written by `npm run api:update` from the types. Do not edit.

## @franzenzenhofer/asanakit-pdf

2 values, 4 types

```ts
const sheetToPdf: (sheet: SheetSpec, { readFont, skeletons }: SheetPdfOptions) => Promise<SheetPdf>;
const svgToPdf: (pages: readonly string[], options: PdfOptions) => Promise<Uint8Array<ArrayBuffer>>;
interface PdfOptions {
    readonly title: string;
    readonly readFont: ReadFont;
}
type ReadFont = (file: string) => Promise<Uint8Array>;
interface SheetPdf {
    readonly pdf: Uint8Array<ArrayBuffer>;
    readonly problems: readonly Problem[];
}
interface SheetPdfOptions {
    readonly readFont: ReadFont;
    readonly skeletons?: readonly Skeleton[];
}
```
