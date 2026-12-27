# The PDF

- `sheetToPdf` and `svgToPdf` take the SVG of the engine as the one source of the picture. There is no second layout here.
- `src/svg-tree.ts` lists every element and attribute that can be drawn. Anything else is an error, never a gap in the page.
- The bytes are the same in a browser and in Node. `src/same-bytes.ts` is the one file that knows the inside of pdfkit, and pdfkit and the
  packages it stands on are pinned exactly for that reason. `src/pdf.test.ts` has a stored hash, `tests/pdf/bytes.browser.test.ts` compares with Chromium.
- When the stored hash changes on purpose, open a PDF and look at it before you write the new one down.
- The caller hands in the font files with `ReadFont`. No other font takes their place.
- `README.md` says which libraries were checked and why pdfkit was taken. Read it before you replace one.
