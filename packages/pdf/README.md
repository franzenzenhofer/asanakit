# @franzenzenhofer/asanakit-pdf

Turns the printed pages of [asanakit](https://github.com/franzenzenhofer/asanakit#readme) into the bytes of one PDF: vector
paths, text that can be searched and copied, the font inside. The bytes are the same in a browser and in Node.

In Node it needs version 22.13 or later.

```bash
npm install @franzenzenhofer/asanakit-pdf @franzenzenhofer/asanakit-engine @franzenzenhofer/asanakit-library
```

```js
// sun-salutation.mjs: run it with `node sun-salutation.mjs`
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { buildWholeLibrary, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';
import { sheetToPdf, svgToPdf } from '@franzenzenhofer/asanakit-pdf';

const { resolve } = createRequire(import.meta.url);
const readFont = (file) => readFile(resolve(`@franzenzenhofer/asanakit-engine/fonts/${file}`));

const { poses, sheets } = buildWholeLibrary(files, 'the asanakit library');

// A sheet that carries its poses, on its paper.
const { pdf, problems } = await sheetToPdf(sheets.get('surya-namaskara-a'), { readFont });
await writeFile('sun-salutation.pdf', pdf);
console.log(problems);

// Any pictures of the engine, one page each.
await writeFile('boat.pdf', await svgToPdf([renderSvg(poses.get('navasana'))], { title: 'Boat', readFont }));
```

`problems` says what the sheet asks for and cannot have, such as a number of pages that is too small for it. The PDF is whole all the
same. An empty list means that nothing is wrong.

`readFont` gives the bytes of a file of the folder `fonts` of the engine. You say where they come from, and there is no
default: a PDF has this font inside, or there is no PDF. It is asked for the faces that the document needs and for no other.
In Node, `readFontFile` of [`@franzenzenhofer/asanakit`](https://www.npmjs.com/package/@franzenzenhofer/asanakit) does it too. In a browser the files lie where your build puts them, here in `/fonts`:

```js
const readFont = async (file) => {
  const answer = await fetch(`/fonts/${file}`);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
};
```

## What it promises

- **The PDF shows what the SVG shows.** The SVG of the engine is the one source of the picture. An element, an attribute, a
  colour or a character that this package cannot put into the PDF is an error with its name, never a gap and never a box.
  Colours are written as `#rrggbb` or `#rgb`. Greys are written as grey, so a printer can take its black ink alone.
- **The same input gives the same bytes.** There is no date in the file, and its id is made of its title.
- The PDF writer is loaded by the first PDF, not by the import.
- The language of the document is English. The format has no field for another one.

## Why pdfkit

pdfkit 0.21.0 is pinned exactly, because the bytes depend on it. Looked up and measured on 2026-12-26. The sizes are minified
for a browser together with the font reader, and with gzip:

| Checked | Last release | Licence | Size | |
|---|---|---|---|---|
| [`pdfkit`](https://github.com/foliojs/pdfkit) 0.21.0 | 2026-11-20 | MIT | 596 KB, 234 KB with gzip | **Yes**: a build for browsers without Node's modules, subsets of the font, kerning, text as Unicode |
| `pdfkit` with [`@pdfmake/svg-to-pdfkit`](https://github.com/pdfmake/svg-to-pdfkit) 0.2.0 | 2026-11-13 | MIT | 661 KB, 255 KB | No: it passes over an element it does not know without a warning, and gives a weight of 600 and of 700 the same face |
| `pdfkit` with [`svg-to-pdfkit`](https://github.com/alafr/SVG-to-PDFKit) 0.1.8 | 2019-11-24 | MIT | not measured | No: the version before the one above, with the same two faults, no longer maintained |
| [`jspdf`](https://github.com/parallax/jsPDF) 4.2.1 with [`svg2pdf.js`](https://github.com/yWorks/svg2pdf.js) 2.10.0 | 2026-03-17, 2026-12-21 | MIT | 917 KB, 279 KB | No: `svg2pdf.js` needs the DOM of a browser, so Node would need a second way |
| [`pdf-lib`](https://github.com/Hopding/pdf-lib) 1.17.1 with `@pdf-lib/fontkit` 1.1.1 | 2021-11-06, 2020-11-28 | MIT | 1,510 KB, 587 KB | No: no release for five years, and open issues about letters missing in a subset ([1232](https://github.com/Hopding/pdf-lib/issues/1232), [1396](https://github.com/Hopding/pdf-lib/issues/1396)) |
| [`@cantoo/pdf-lib`](https://github.com/cantoo-scribe/pdf-lib) 2.11.1 with `fontkit` 3.1.1 | 2026-09-15 | MIT | 984 KB, 406 KB | No: it sets text without kerning, so lines are wider than in the SVG |
| [`@libpdf/core`](https://github.com/LibPDF-js/core) 0.5.4 | 2026-12-06 | MIT | 1,014 KB, 260 KB | No: young, larger, and `GPOS`, the table with the kerning of this font, does not occur in its code; not tried further |
| `mupdf` 1.28.6 | 2026-11-09 | AGPL-3.0 | not measured | No: the licence does not go with an MIT package |

So the way from SVG to pdfkit is written here. It is short, because the engine uses seven elements, and strict.

pdfkit had six open issues with the word "subset" on that day. One of them is about letters that vanish depending on their order
([1259](https://github.com/foliojs/pdfkit/issues/1259)). It was reported for a font with CFF outlines; ours has TrueType outlines.
Checked for the four faces with fontkit 3.1.1: 130 letters and signs, alone and in 52 orders, all with the outlines of the font.

What stands on pdfkit's inside is in one file, `src/same-bytes.ts`: pdfkit compresses with the zlib of Node in Node and with
`fflate` in a browser, and the two give different bytes, so here `fflate` compresses everywhere.
`@rgrove/parse-xml` (ISC) reads the SVG. Its version 4 is used.
All other packages that come along (`fontkit`, `fflate`, `linebreak`, `png-js`, `@noble/ciphers`, `@noble/hashes`, `brotli`, `dfa`,
`restructure`, `unicode-properties`, `unicode-trie`) are under the MIT licence.

## The font in a PDF

The PDF holds the letters it needs of Source Sans 3, by Adobe, under the
[SIL Open Font License 1.1](https://github.com/adobe-fonts/source-sans/blob/3.052R/LICENSE.md). That is allowed, and the PDF
does not come under that licence:

- Condition 5 of the licence says: "The requirement for fonts to remain under this license does not apply to any document
  created using the Font Software."
- The [FAQ of the licence](https://openfontlicense.org/ofl-faq/) answers question 1.12, whether one can embed such fonts in a
  document: "Yes, either in full or a subset." And in 1.13: "Referencing or embedding an OFL font in any document does not change
  the license of the document itself."
- "Source" is a reserved font name, which a changed font must not carry (condition 3). By 1.12 of the FAQ the restrictions on
  changing and handing on a font "do not apply, as the font is not intended for use outside the document". In the file the subset is called `CZZZZZ+SourceSans3-Regular`: six
  letters and a plus are how PDF marks a part of a font.

This is a reading of the texts, not the advice of a lawyer. A subset as a font file of its own, for instance for a web page, is
another matter: it must not have the name "Source". This package never hands one out.

## Licence

MIT
