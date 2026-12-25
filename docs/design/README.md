# asanakit Studio

## State of this design (note by the lead, 2026-12-25)

Made by Codex `gpt-6.3-astra` with image generation. The run stopped when the Codex workspace ran out of
credits, so this design is **not complete**. It is finished by resuming the same Codex session; until this
note is removed, treat the list below as the truth.

- Complete: the idea, colour, lettering, frame and rhythm, the state contract and the controls (this file up
  to "Controls and containers"), and `tokens.css`.
- Present images, all with the approved figure: `mockups/03-asana-editor-phone.webp`,
  `mockups/21-figure-sheet.webp`, `mockups/22-key-visual.webp`, `mockups/23-app-icon.webp`.
- Missing images: the other eight phone screens, the settings screen, the four laptop screens and the
  printed sheet. Links in this file to those images lead nowhere yet.
- Missing text: the figure in the interface, motion, the printed sheet, the per-screen specs, the words, the
  list of what was not checked.
- Known faults in what is present: the bottom row of the figure sheet shows Outline, Solid and Anatomy as a
  realistic illustrated person; the engine draws those styles from the skeleton as simple volumes, so that
  row is to be redone. Where this file says "far limb", the grey limbs are the left side of the body.
- `figure-reference.png` is not generated: it is real engine output (style `stick`, commit `eea40ef`), the
  figure the owner approved. It is the reference for the default figure.

## The idea

Every body stands, sits or rests on a fine line of ink. Just below it a teacher can count a breath for each short blue stroke. The same drawing, line and count travel together from the phone to the paper beside the mat.

Start with [the poster](mockups/22-key-visual.webp), [the teaching view](mockups/04-sheet-view-phone.webp), [the paper](mockups/20-print-sheet.webp) and [the figure plate](mockups/21-figure-sheet.webp). **The written specification wins over every image.** Use [tokens.css](tokens.css) for values. Follow the [product decisions](../concept/studio.md) for behavior and the [wireframe](../concept/studio-wireframe.html) for sample content. The generated images describe composition and weight. Render the real data in the app.

| Keep | Reject | Reason |
|---|---|---|
| A teacher's fine pen drawing, an open oval, a little grey | A rigid pictogram with a filled head | When the teacher turns the pose the light far limb reveals depth. The head stays open even in a small cell. |
| One ground line per drawing, names below | Boxes around every object | Across a row, compare contact points before reading. |
| Medium titles and a quiet italic second line | Heavy display lettering | A block of black type beside a few pen strokes would become the first thing the eye sees. Give the figure the largest uninterrupted space. |
| Count in words with a short tally | A meter or countdown | Five strokes mean five breaths on each named side. A copier can lose the blue and keep the instructions. |
| Source under the title, scope at the change | A confirmation after every edit | Teachers can see whose work will change before they touch it. |
| A taller row or another page | Condensed type or clipped cues | A long name and a teacher's own words deserve the same space as a short name. |

## Ink and paper

Ratios below are linear sRGB luminance ratios with the standard 0.05 offset, rounded to two decimals. Columns are backgrounds. Fill against fill and optional rule contrast are included for reference. Always use separate edges or explicit text for meaning.

| Token | Hex | Role | Paper | White | Desk | Wash |
|---|---|---|---:|---:|---:|---:|
| `--paper` | #fcfbf7 | Main screen, rails and dock | 1 | 1.04 | 1.11 | 1.11 |
| `--white` | #ffffff | Print, fields, handle interior, primary label | 1.04 | 1 | 1.15 | 1.15 |
| `--desk` | #f1efe9 | Around pages, inert dialog surround, disabled fill | 1.11 | 1.15 | 1 | 1.00 |
| `--wash` | #eceefb | Open row, press on light control, review line | 1.11 | 1.15 | 1.00 | 1 |
| `--ink` | #1a1817 | Head outline, spine, near limbs, primary text and ground | 17.09 | 17.69 | 15.39 | 15.32 |
| `--soft` | #57534d | Supporting text, Sanskrit, hints and disabled labels | 7.38 | 7.64 | 6.64 | 6.62 |
| `--far` | #726f69 | Far limbs and control edges only | 4.84 | 5.01 | 4.36 | 4.34 |
| `--link` | #000000 | Underlined links, printed ink | 20.28 | 21 | 18.26 | 18.19 |
| `--blue` | #303cc4 | Count marks, active edge, focus, primary fill | 7.89 | 8.17 | 7.11 | 7.08 |
| `--down` | #222b91 | Primary held down | 11.13 | 11.52 | 10.02 | 9.98 |
| `--error` | #a32e26 | Invalid field edge and reason, body warning | 6.81 | 7.06 | 6.14 | 6.11 |
| `--line` | #d5d2c9 | Optional separators only | 1.46 | 1.51 | 1.31 | 1.31 |
| `--ruled` | #1b3859 | Ruled pose strokes | 11.55 | 11.96 | 10.40 | 10.36 |
| `--muscle` | #aaa59e | Anatomy fill inside ink contours only | 2.36 | 2.45 | 2.13 | 2.12 |

White on blue reads at 8.17:1, white on down at 11.52:1. Keep all other text on the four light surfaces. Minimum text contrast is 4.5:1. Keep labels opaque, including hints. No other theme or surface effects.

## Lettering

Use Source Sans 3 (`--family`) throughout. Self-host upright and real italic with extended Latin coverage, keep copyright and SIL Open Font License 1.1 with the files. Use the same release for browser, sheet measurement and embedded PDF fonts. See [Adobe's release](https://github.com/adobe-fonts/source-sans), [licence](https://raw.githubusercontent.com/adobe-fonts/source-sans/release/LICENSE.md) and [face metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/sourcesans3/METADATA.pb). Wait for the faces before fitting or exporting. On load failure show the font error and Retry. Keep reading available in the generic sans family.

Use each token as a CSS font shorthand. Values are size / line height in px at `--base` 16px. Respect larger user settings. Keep the root at the browser default. Weights are `--regular` 400, `--medium` 500 and `--strong` 600.

| Token | px | Use |
|---|---|---|
| `--label` | 16 / 22 | Facts, fields, dates, status, disclosure copy |
| `--action` | 16 / 22 | Buttons, selected tabs, L and R, counts |
| `--sanskrit` | 16 / 24 | Regular italic directly under English |
| `--body` | 18 / 26 | Cues, teacher notes, descriptions, differences |
| `--name` | 18 / 24 | Object names, compact editor title, rail wordmark |
| `--section` | 20 / 26 | Section starts, names in teaching view |
| `--title` | 26 / 32 | Object or dialog title |
| `--display` | 32 / 38 | Library, My work and wide document titles |

Apply `--tight` to title and display only. Sentence case. Align prose and labels left. Center the two names under each index figure. Use tabular numerals for steps, counts and inputs. English document language. Wrap Vīrabhadrāsana B, Vṛkṣāsana and Śavāsana in `lang="sa-Latn"`. Keep NFC text, letter spacing normal, no artificial slant. Break at spaces first, then between grapheme clusters if necessary. Allow another line and preserve the depth of marks below ṭ, ṇ, ṣ and ṛ. Use the engine's normalized spelling only for matching.

## Frame and rhythm

- `--s1` 4px joins a name to its reading. `--s2` 8px joins related actions. `--s3` 12px pads a row vertically. `--s4` 16px separates objects. `--s6` 24px separates sections. `--s8` 32px starts a new work area.
- Phone reference `--phone-w` by `--phone-h`, 390 by 844px. Two equal tracks inside s4 edges with s4 gap. Span both for a document. Dock reserves `--dock` 56px plus `--safe`. Reserve the measured wrapped height when taller. Give scroll containers matching scroll padding.
- Laptop reference `--laptop-w` by `--laptop-h`, 1440 by 900px. At `--bp-laptop` 900px replace dock with `--rail-small` 120px, inset main by s4. At `--bp-wide` 1200px use `--rail` 192px, s8 edges and s6 column gaps. Use five index tracks until `--bp-six` 1560px, then six. Ordinary two-pane views give flexible space to the figure and `--tools` 360px to controls. Limit reading columns to `--reading` 680px. Resolve breakpoint custom properties into media queries at build time.
- Reflow by available space. At double zoom allow the narrower frame, wrap text and toolbars, then stack paired controls or reduce the grid to one track if labels or targets collide. Keep reading and tab order. Local horizontal scroll only for the angle list, variation chooser, page at zoom and source text. Ensure focus scrolls into view. No clipping at the dock or software keyboard.
- `--flat` square edges on pages, rail, rows. `--corner` 4px only for controls and dialog. `--round` for circular landmarks and radio wells. `--elevation` none. `--hair` 1px powers `--divider` for groups, `--edge` for controls, `--floor` for section rules. `--stroke` 2px for line icons, `--rule` 3px for selected edges. No raised cards.

## Components

### State contract for the whole kit

Apply this table to every component below, including controls inside rows, menus and dialogs. Static content inherits the container's status and stays outside the tab order. Only choices can stay selected. A command returns to rest on release. A container delegates press and focus to its actual controls. An unavailable action with no possible value uses the disabled state. A collection uses its screen's named start action when empty.

| State | Rendering and behavior |
|---|---|
| Rest | Paper, ink and label unless a component specifies otherwise. Interactive targets at least `--hit` 44px square, including icon, link, handle and disclosure. Entire label activates its field. |
| Pressed | Light surfaces fill with wash, solid blue goes to down. Keep the outline or selection mark. Commit on release inside. Cancel on Escape or pointer cancellation. |
| Focus | `:focus-visible` uses `--focus` outside with `--gap` 2px of paper visible. Reserve space around the ring. Never replace selected styling. Back and dialog close restore focus to the opener. |
| Selected | Action weight, blue rule and current, pressed or checked semantics. Lists use a leading rule and wash. Tabs underline. Checkboxes use an actual check. Text states the choice. |
| Disabled | Desk fill, soft text, edge, native disabled where possible. Explain the missing condition alongside. Preserve layout and current value. |
| Busy | Keep the object visible. Flag its region busy, prevent duplicate commits and put a live verb in the action or adjacent status, such as “Preparing PDF”. Reserve width for both labels. |
| Error | Error edge plus a plain reason and recovery action at the source. Connect the reason to the field. Keep edits, announce once, focus the first invalid field on submit. A body warning leaves Done enabled. |
| Empty | Keep the heading and relevant controls. Give one short explanation with the actual next actions. Clear search restores the full list. Omit empty optional metadata and its space. |

### Controls and containers

| Component | Anatomy, dimensions and local states |
|---|---|
| Command | `--control` 48px minimum height, s4 horizontal inset, s2 gap, action text. One solid blue primary at most, white label. Secondary uses edge. Quiet command has plain ink. Icon only uses a hit square, centered `--icon` 20px glyph and accessible name. Use plain strokes for Back, Close, plus, minus, search, grip and disclosure. Destructive action says Remove or Delete in error ink and provides Undo. |
| Link and origin | Black, always underlined, even during press. Origin immediately below the title in label text. “From” plus the name opens the trail. Inside the trail only a present parent is linked. A missing parent keeps its name as soft text. |
| Navigation and toolbar | Two equal text buttons in the phone dock, active rule above. Stack below mark and wordmark on the laptop rail with active rule below. Divider at content edge. Object toolbar at least dock high, s2 gaps, Back left, commands right. Wrap object titles on a second row. Editors replace the phone dock with document actions. Back follows browser history, including dialogs. |
| Tabs and angle strip | Single choice with s3 inline padding per item, hit height, divider across base. Rule aligned to active text. Use tablist for panels, radio group for value choices. Arrow keys move within group, Home and End reach extremes. Keep chosen item visible. |
| Field and search | Label above by s1, control minimum, white, edge, s3 inset. Search has magnifier, accessible label and Clear on entry. Count in hint follows the library. Textarea starts at two control heights and grows. Source text wraps optionally. Keep pasted text intact on invalid input. |
| Filter, select and menu | Rectangular trigger, edge and trailing chevron. Filter says Family or Level until chosen, then label the value and show selected edge. Open a native select or a list of hit-high check rows. Commit closes single choice. Multiple selection has Done and Clear. Empty dependent list explains how to change the filter. |
| Checkbox, radio and switch | Hit row, icon-sized well, stroke edge, s2 to label. Blue fill with white check, minus for mixed, dot for radio. Use checkboxes for Both sides, notes and screen wake. Announce refused wake lock and clear the check. |
| Stepper and range | Minus and plus hit squares around a tabular field with unit. Disable only the end at its limit. Switch breaths to seconds explicitly. Precise uses labelled native range plus numeric field and unit, control height, icon thumb and blue current track. Announce the resulting value. |
| Disclosure and dialog | Hit-high summary, swapped chevron, expanded content inset s3 with divider. Native dialog fills phone or centers at max `--dialog` 520px on desk, s6 padding, edge. Title and Close first, scrolling body, commands last. Constrain tab order, Escape cancels. No entrance animation. |
| Review and status | One label line with wrapping quiet actions, s3 vertical inset and divider. Wash for decisions, error for a problem. Keep adjacent to the affected item. Use a polite live region for edits and undo, alert for blocked import or storage failure. Status stays until resolved or dismissed. |
| File input | Full-width command above paste field. On laptop plain edge surrounds the drop area, wash and blue rule while a file is over it. File picker is always available. List parsed names and outcomes before import. Reject unreadable content with reason and choose-again action. |
