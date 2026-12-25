# Continue the design job

Your last run stopped in the middle because the workspace ran out of credits. Nothing is wrong with your
direction: the owner's figure is right in the four images you kept. Pick up where you stopped and finish the
whole job as the original brief and the correction describe it.

Read `docs/design/README.md` first. The lead added a note at its top ("State of this design") that lists what
is present and what is missing. When you are done, delete that note: the file must then be complete on its own.

This run uses another Codex home (`~/.codex-arthur`), so generated images land in
`~/.codex-arthur/generated_images/`, not in `~/.codex/generated_images/`.

Five things to fix on the way:
1. In the engine's default style the grey limbs are the LEFT side of the body (a fixed tone per body side),
   not the far side. Say it that way in the README and keep it that way in the images.
2. The bottom row of `21-figure-sheet.webp` shows Outline, Solid and Anatomy as a realistic illustrated
   person. The engine draws every style from the same 21-bone skeleton, so these styles are simple volumes on
   that skeleton: tapered limbs, a trunk shape, an oval head; no face, no hair, no clothing. Regenerate the
   figure sheet with that row redone, and use the same in the settings screen.
3. The README links to images that do not exist yet. Every link must resolve when you finish.
4. The owner's rule: no fallbacks. The Lettering section says to keep reading available in the generic sans
   family when the font fails to load. Change it: the font files ship with the app, and a font that does
   not load is an error the app shows, with Retry; nothing is drawn or measured in another typeface.
5. The owner's rule: no legacy. The app reads one format version and takes nothing over from the earlier app.
   So no screen, state or wording about migrating, upgrading, importing from the old app, or old links. A
   file or link in another version gets one plain message: it was made with an earlier asanakit and cannot be
   opened here.

Still to make, with the approved figure (`docs/design/figure-reference.png` and the attached images are the
reference; open each result and compare):
- Phone: `01-library-phone`, `02-asana-phone`, `04-sheet-view-phone`, `05-sheet-builder-phone`,
  `06-origin-remix-phone`, `07-share-import-phone`, `08-print-preview-phone`, `09-my-work-phone`,
  `10-settings-phone`.
- Laptop: `01-library-desktop`, `03-asana-editor-desktop`, `05-sheet-builder-desktop`,
  `08-print-preview-desktop`.
- `20-print-sheet`, and the redone `21-figure-sheet`.
- The missing parts of the README: the figure in the interface, motion, the printed sheet, the per-screen
  specs (ten screens now, with settings), the words, what you did not check. Keep `tokens.css` and the README
  in step: no token unused, no value in the README that is not a token.

Originals as PNG into `out/design-originals/`, WebP copies into `docs/design/mockups/`, content credentials
stripped, as before. Do not commit. End with the final message the original brief asks for.
