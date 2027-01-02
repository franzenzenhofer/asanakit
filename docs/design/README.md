# asanakit Studio

Visual specification for phone, laptop and paper.

**[look.md](look.md) decides how the Studio looks since 2027-01-01, and [flow.md](flow.md) where its screens lead. They win over everything here.** The parts about colours, lettering,
measures and the bars say the same as they do. The mockups below are older: take from them what is on a screen, and neither colours nor type. The ten screens are
rebuilt one after the other by the tickets of `docs/roadmap/E12-look-start-settings.md`.

## The idea

Every body stands, sits or rests on a fine line of ink. Just below it a teacher can count a breath for each short stroke. The same drawing, line and count travel together from the phone to the paper beside the mat.

Start with [the poster](mockups/22-key-visual.webp), [the teaching view](mockups/04-sheet-view-phone.webp), [the paper](mockups/20-print-sheet.webp) and [the figure plate](mockups/21-figure-sheet.webp). **The written specification wins over every image.** Use [tokens.css](tokens.css) for values. Follow the [product decisions](../concept/studio.md) for behavior and the [wireframe](../concept/studio-wireframe.html) for sample content. The single-format rule and font requirements below take precedence. The generated images describe composition and weight. Render the real data in the app.

| Keep | Reject | Reason |
|---|---|---|
| A teacher's fine pen drawing, an open oval, a little grey | A rigid pictogram with a filled head | The left arm and leg stay grey when the teacher turns the pose. The head stays open even in a small cell. |
| One ground line per drawing, names below | Boxes around every object | Across a row, compare contact points before reading. |
| Titles in a book serif and a quiet italic second line | Heavy display lettering | A block of black type beside a few pen strokes would become the first thing the eye sees. Give the figure the largest uninterrupted space. |
| Count in words with a short tally | A meter or countdown | Five strokes mean five breaths on each named side. A copier can lose them and keep the instructions. |
| Source under the title, scope at the change | A confirmation after every edit | Teachers can see whose work will change before they touch it. |
| A taller row or another page | Condensed type or clipped cues | A long name and a teacher's own words deserve the same space as a short name. |

## Ink and paper

Measured contrast: linear sRGB luminance with the standard 0.05 offset, rounded to two decimals. Text needs 4.5:1, an edge 3:1.

| Token | Hex | Role | On paper | On wash |
|---|---|---|---:|---:|
| `--paper` | #ffffff | Every screen, every field, print | 1 | 1.12 |
| `--wash` | #f2f2f2 | What is open or held down, around the pages of a sheet, disabled fill | 1.12 | 1 |
| `--ink` | #111111 | Text, links, edges, focus, the ground, the chosen value of a switch | 18.88 | 16.87 |
| `--soft` | #555555 | Supporting text, Sanskrit, hints and disabled labels | 7.46 | 6.66 |
| `--green` | #246440 | The one filled button, ticks, the current tab. Nothing else | 7.07 | 6.31 |
| `--green-down` | #184a2e | The filled button held down | 10.21 | 9.12 |
| `--error` | #a11616 | Invalid field edge and reason, body warning | 7.95 | 7.1 |
| `--left` | #726f69 | The sample of the left side in the key beside a figure | 5.01 | 4.47 |
| `--ruled` | #1b3859 | Ruled pose strokes | 11.96 | 10.68 |
| `--working` | #d1495b | A working muscle in Anatomy, a full patch inside ink contours only | 4.36 | 3.9 |
| `--stretched` | #3d7ea6 | A stretched muscle in Anatomy, always striped | 4.44 | 3.96 |
| `--print-left` | #6f6f6f | Left limbs on the white page | 5.02 | 4.49 |

White on green reads at 7.07:1, white on green held down at 10.21:1. Keep all other text on paper and wash. Keep labels opaque, including hints. No other theme or surface effects.

## Lettering

Names, titles, sections and the cue of the teacher are written in EB Garamond (`--book`), everything else in Source Sans 3 (`--family`). EB Garamond looks small, so nothing in it is below 20px. It is for the screen alone: every picture, sheet and file has Source Sans 3. Where it comes from, and what was cut from it, is in `apps/studio/fonts/README.md`.

Self-host upright and real italic with extended Latin coverage, keep copyright and SIL Open Font License 1.1 with the files. Use the same release for browser, sheet measurement and embedded PDF fonts. See [Adobe's release](https://github.com/adobe-fonts/source-sans), [licence](https://raw.githubusercontent.com/adobe-fonts/source-sans/release/LICENSE.md) and [face metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/sourcesans3/METADATA.pb). Bundle all faces with the app. Gate drawing, layout measurement and export on successful load and glyph checks. On failure show “Studio could not load its typeface.” and Retry. Ship this one error notice and the Retry label as static Source Sans 3 outlines with equivalent accessible text and a real button, independent of the font loader. Retry loads the same assets. Never measure or draw in a substitute typeface.

Use each token as a CSS font shorthand. Values are size / line height in px at `--base` 16px. Respect larger user settings. Keep the root at the browser default. Weights are `--regular` 400 and `--strong` 600; the serif has 400 alone.

| Token | px | Typeface | Use |
|---|---|---|---|
| `--label` | 17 / 23 | Sans | Facts, dates, status, hints |
| `--body` | 18 / 26 | Sans | Fields, notes, descriptions, differences, tabs |
| `--action` | 18 / 23, 600 | Sans | Buttons, the current tab, L and R, counts |
| `--sanskrit` | 21 / 27, below 360px 20 | Serif, true italic | Under the English name |
| `--cue` | 22 / 30 | Serif | What the teacher says |
| `--name` | 24 / 29 | Serif | Names in lists, title of an editor |
| `--section` | 30 / 35 | Serif | Section starts, wordmark |
| `--title` | 40 / 43, below 360px 34, on a laptop 48 | Serif | Title of a screen and of a dialog |

Sentence case. Align prose and labels left. Center the two names under each index figure. Use tabular numerals for steps, counts and inputs. English document language. Wrap Vīrabhadrāsana B, Vṛkṣāsana and Śavāsana in `lang="sa-Latn"`. Keep NFC text, letter spacing normal, no artificial slant. Break at spaces first, then between grapheme clusters if necessary. Allow another line and preserve the depth of marks below ṭ, ṇ, ṣ and ṛ. Use the engine's normalized spelling only for matching.

## Frame and rhythm

- `--s1` 4px joins a name to its reading. `--s2` 8px joins related actions. `--s3` 12px pads a row vertically. `--s4` 16px separates objects. `--s6` 24px separates sections. `--s8` 32px starts a new work area, `--s16` 64px a new section of a sheet. `--side` is the edge of a page: 20px, below 360px 16px, on a laptop 48px.
- Phone reference `--phone-w` by `--phone-h`, 390 by 844px. Two equal tracks inside the edges with s4 gap. Span both for a document. The bar at the top is `--top` 64px high, on a laptop 84px, and scrolls with the page. The dock reserves `--dock` 56px plus `--safe`. Reserve the measured wrapped height when taller. Give scroll containers matching scroll padding.
- Laptop reference `--laptop-w` by `--laptop-h`, 1440 by 900px. At `--bp-laptop` 900px the two places go from the dock into the bar at the top. Content is at most `--page` 1200px wide. At `--bp-wide` 1200px use s6 column gaps. Use five index tracks until `--bp-six` 1560px, then six. Ordinary two-pane views give flexible space to the figure and `--tools` 360px to controls. Limit reading columns to `--reading` 680px. Resolve breakpoint custom properties into media queries at build time.
- Reflow by available space. At double zoom allow the narrower frame, wrap text and toolbars, then stack paired controls or reduce the grid to one track if labels or targets collide. Keep reading and tab order. Local horizontal scroll only for the angle list, variation chooser, page at zoom and source text. Ensure focus scrolls into view. No clipping at the dock or software keyboard.
- `--flat` square edges on everything. `--round` for circular landmarks and radio wells. `--elevation` none. No box stands around a group and no hairline between rows: space parts them, and the ground line (`ui/ground.tsx`), which runs from edge to edge. `--edge`, 1.5px of ink, is for outlined buttons, wells, the line a field stands on, and the upper end of a bar that stays. `--stroke` 2px for the focus, `--rule` 3px for the current tab and a chosen value. No raised cards.

## Components

### State contract for the whole kit

Apply this table to every component below, including controls inside rows, menus and dialogs. Static content inherits the container's status and stays outside the tab order. Only choices can stay selected. A command returns to rest on release. A container delegates press and focus to its actual controls. An unavailable action with no possible value uses the disabled state. A collection uses its screen's named start action when empty. Hover changes nothing. No theme switch, hover selectors or motion preference branches.

| State | Rendering and behavior |
|---|---|
| Rest | Paper, ink and label unless a component specifies otherwise. Interactive targets at least `--hit` 44px square, including icon, link, handle and disclosure. Entire label activates its field. |
| Pressed | Light surfaces fill with wash, green goes to green-down. Keep the outline or selection mark. Commit on release inside. Cancel on Escape or pointer cancellation. |
| Focus | `:focus-visible` uses `--focus` outside with `--gap` 3px of paper visible. Reserve space around the ring. A title that gets the focus when its screen opens shows none. Never replace selected styling. Back and dialog close restore focus to the opener. |
| Selected | Action weight, ink rule (green for a tab) and current, pressed or checked semantics. Lists use a leading rule and wash. Tabs underline. Checkboxes use an actual check. Text states the choice. |
| Disabled | What has a fill or an edge at rest gets wash, soft text and edge. A quiet command, an icon alone, a link and a tab have neither and get none: only their text or icon turns soft, so that they never weigh more than the ones that work. Forced colors show both in the grey of the system. Native disabled where possible. Explain the missing condition alongside. Preserve layout and current value. |
| Busy | Keep the object visible. Flag its region busy, prevent duplicate commits and put a live verb in the action or adjacent status, such as “Preparing PDF”. Reserve width for both labels. |
| Error | Error edge plus a plain reason and recovery action at the source. Connect the reason to the field. Keep edits, announce once, focus the first invalid field on submit. A body warning leaves Save enabled. |
| Empty | Keep the heading and relevant controls. Give one short explanation with the actual next actions. Clear search restores the full list. Omit empty optional metadata and its space. |

### Controls and containers

| Component | Anatomy, dimensions and local states |
|---|---|
| Command | `--control` 52px minimum height, s4 horizontal inset, s2 gap, action text. One green primary at most, white label. Secondary uses edge. Quiet command has plain ink. Icon only uses a hit square, centered `--icon` 24px glyph and accessible name. Use plain strokes for Back, Close, plus, minus, search, grip and disclosure. Destructive action says Remove or Delete in error ink and provides Undo. |
| Link and origin | Ink, always underlined, even during press. Origin immediately below the title in label text. “From” plus the name opens the trail. Inside the trail only a present parent is linked. A missing parent keeps its name as soft text. |
| Bar at the top and navigation | The first line of every screen, also of an editor and of a dialog: the mark with the wordmark at the left, which leads Home, and the settings icon at the right. Back from Settings leads to the same place, scrolled as before. Home and Asanas stand between them on a laptop. On a phone they are the dock, on these two places alone. The current one is green, in action weight, with a rule below its word. Object toolbar at least dock high, s2 gaps, Back left, commands right. Wrap object titles on a second row. Back follows browser history, including dialogs. |
| Tabs and angle strip | Single choice with s3 inline padding per item, hit height. Rule aligned to active text. Use tablist for panels, radio group for value choices. Arrow keys move within group, Home and End reach extremes. Keep chosen item visible. |
| Field and search | Label above by s1, control minimum, on a line of ink, without a box. Search has magnifier, accessible label and Clear on entry. Count in hint follows the library. Textarea starts at two control heights and grows. Source text wraps optionally. Keep pasted text intact on invalid input. |
| Filter, select and menu | Rectangular trigger, edge and trailing chevron. Filter says Family or Level until chosen, then label the value and show selected edge. Open a native select or a list of hit-high check rows. Commit closes single choice. Multiple selection has Done and Clear. Empty dependent list explains how to change the filter. |
| Checkbox, radio and switch | Hit row, `--well` 26px square with the edge, s2 to label. Green check in the white well, minus for mixed, dot of ink for radio. Use checkboxes for Move both sides together, notes and screen wake. Announce refused wake lock and clear the check. |
| Stepper and range | Minus and plus hit squares around a tabular field with unit. Disable only the end at its limit. Switch breaths to seconds explicitly. Precise uses labelled native range plus numeric field and unit, control height, icon thumb and ink current track. Announce the resulting value. |
| Disclosure and dialog | Hit-high summary, swapped chevron, expanded content below it. A native dialog is a screen of its own at every width, with the bar at the top; on a laptop its content has reading width. Title and Close first, scrolling body, commands last. Constrain tab order, Escape cancels. No entrance animation. |
| Review and status | One label line with wrapping quiet actions, s3 vertical inset. Wash for decisions, error for a problem. Keep adjacent to the affected item. Use a polite live region for edits and undo, alert for blocked import or storage failure. Status stays until resolved or dismissed. What a new copy is, is said until its first change or until another page opens. No clock takes a status away. |
| File input | Full-width command above paste field. On laptop plain edge surrounds the drop area, wash and a rule while a file is over it. File picker is always available. List parsed names and outcomes before import. Reject unreadable content with reason and choose-again action. |

### Figure and ground

[The owner's reference](figure-reference.png) is actual engine output. Follow its contours over any generated detail. All poses, thumbnails, comparisons, settings samples and exports come from the same solved 21-bone skeleton. Camera changes projection and occlusion. Style changes the drawing. Neither changes the pose. Use the engine's pose and style data. Never trace the mockups or invent a second side view.

1. Fit full projected bounds including feet, props and stroke ends inside the available width and drawing height, with s2 air on each edge. Center horizontally. Align grounds in a row of cells. Preserve aspect. Anchor comparison pairs to the same scale, camera and floor. Reserve s1 before the name.
2. Let H be the height of the upright rig at that drawing scale. A lowered pose keeps its pen weight. The Hand-drawn line is `--bone` times H, floored at `--bone-min`. At an upright height of 100px that gives 1.2px. Outline the open head, long axis `--head` times H and width `--oval` times that axis, aligned with the head bone. Keep a little neck visible. One spine, short shoulders and pelvis, single strokes out to the limbs, clear elbow and knee bends, small slanted feet, no hands. Round caps and joins. Stop the neck at the oval.
3. For `stick`, vary the path between joints by at most `--waver` times H, seeded by bone identity, continuous at endpoints. Keep the same seed across exports and movement. A single gently wavy ground line spans the cell inside its air, weight `--ground` times H with the same minimum. The floor stays horizontal. For `blueprint` use ruled ink, exact segments and a straight floor.
4. The person's **left** arm and leg use left grey at every angle, including when nearer the camera. Right limbs use ink, or ruled ink in Ruled. Split the girdles at the spine. Draw in depth order. R is on the viewer's left in Front, L on the right. Project the letter positions with the body in Back and oblique views. Reserve a separate action-type line beside or below the ground. When projections coincide use a stacked key “R black” and “L grey” with matching samples, identifying blue in Ruled. Keep the named side in step text as well. Never infer a practice side from which stroke is darker.
5. The three volume styles use tapered bone envelopes joined at the solved joints, one trunk between the girdles and an oval on the same head axis. Outline has a surface interior and fine contour. Solid fills the shape in its side inks. Anatomy adds simple patches, full in `--working` and striped in `--stretched`, within the outlined volumes at engine muscle positions. No skin detail, face, hair, clothes or shadows. Keep the left contour grey and visible. [Compare the five samples](mockups/21-figure-sheet.webp).

| Place | Drawing space and behavior |
|---|---|
| Index tile | Full track width, `--tile` 168px high on phone, `--tile-wide` 216px on laptop. No enclosing border. One open button for drawing and names, sibling plus command in the top end corner. Keep its hit area clear of the drawing. |
| Step and object row | `--sample` 96px square for every step of a sheet, open or not, in the builder and in Insert from a sheet, and for a variation, a style sample or the cover beside a collection. `--thumb` 64px square for the cover of an object in My work, a collection or the sheet index. Fit width first and let words wrap. When less than eight times the base size is left beside the figure of a step, as with text of twice the size, put name and facts under it, as wide as the row. |
| Stage | `--stage` 256px high for a phone detail or editor. `--step` 320px for a step of a sheet that is read. `--stage-wide` 520px for laptop. Reduce blank air first in short viewports. Place tools below or alongside. Their overlap limit is `--cover-limit` of the stage, at most 45 of every 100 units. Prefer no overlap. |
| Printed cell | Use the physical drawing slot below. Preserve ground and contact, even for a lying pose. Use a single shared scale within each comparison or style sample set. |

Give each figure a text alternative generated from its name, side and camera. Include number, count or duration, breath phase and note on steps. One spoken example is “Step 2, Warrior II, front view, left then right, five breaths each.” Avoid reading the visible caption twice. A missing drawing keeps its name, space, reason and Retry. Never substitute another pose or revision.

### Moving a body

In Move, pin white circles with an ink stroke to head, shoulders, elbows, hand endpoints, hips, knees and feet. Rest diameter `--joint` 12px, selected `--picked` 20px with rule weight. Planted endpoints use filled ink `--anchor` 14px squares with a named Release action. Draw handles after the pose. Keep them in every tab, where taking one opens Move. Hide them from prints and comparison. Keep the selection name and planted state in text. Locked joints name the reason. A warning marks the joint with an error outline and a review line with the offered fix.

Give each control a hit square. When squares intersect, use one target for the cluster that opens a list of the named joints in hit rows. Selecting one closes the list, focuses that handle and assigns the whole target to it for the next drag. Restore the group after release. Keep a labelled joint selector beside the nudge controls so an obscured joint is reachable. Tab to the group, arrow through joints, Enter to select, then Tab to the same buttons used for touch. Escape cancels a drag. Announce the side, change and resulting angle on commit.

### Counts, mark and icon

Place a short group of right-leaning strokes beside the written count. Draw a round-capped line `--tick-height` high, `--tick-width` wide, rotate by `--tick-rise` from vertical, repeat every `--tick-pitch`. Break after `--tick-group` strokes with s2 extra space. Above `--tick-groups` full groups or when the row wraps, use the words alone. Seconds and minutes have no strokes. For both sides draw the count once, per side, with the side order in text. Decorative strokes stay out of speech. No ticking or progress behavior.

The mark is somebody who sits, seen from the front: head, one stroke from knee to knee over the shoulders, two crossed shins, the ground. Five strokes of the engine's pen, drawn by `npm run studio:pictures`. `--mark` 32px beside the wordmark "asanakit", in lower case, in the serif. The app icon is the mark in ink on a white square with air for the mask of a platform, the favicon goes to the edges. `npm run studio:pictures` makes both, and the picture for a message with the link.

### Motion

Only the background of a pressed or newly selected control changes over `--state-time` 120ms with `--ease` ease-out so the finger gets a brief acknowledgment. The rule, check, focus ring and error are immediate. Use `--instant` 0ms for every other transition. Drag and orbit follow input directly, without momentum. A reorder shows an insertion rule until release. Keep the original in place until the drop. Original comparison switches directly so the teacher can see what changed. No animated pages, looping indicators, hover styles or alternate motion path.

## The page beside the mat

Use [Tuesday beginners on paper](mockups/20-print-sheet.webp) as a reading test. First see the two rows of figures, then the repeat at the end of Standing, then the order and hold below each foot line. This short arrangement has two rounds of Tree and Warrior II, left then right for five breaths each. Floor has Bound Angle for 90 seconds and Corpse Pose for five minutes. The shared example in Share is a longer arrangement.

- Portrait A4 is `--a4-w` by `--a4-h` (210 by 297mm). Letter uses `--letter-w` by `--letter-h` (215.9 by 279.4mm). Exchange axes for landscape. Keep `--margin` 12mm on all sides. In the example the live rectangle is 186 by 273mm. Cover the page in white, without a border or crop marks.
- Use one measured page layout for phone, laptop, print, embedded-font vector PDF and each PNG. Title over description, then full-width section name with repeat flush right and `--page-rule` 0.25mm black line below. Reserve one body line plus `--pad` above it for the footer, teacher's text left and page / total right. Wrap and reserve extra lines if needed.
- Separate sections and columns by `--gutter` 6mm. Cell width is live width less inter-column gutters divided by column count. Two columns on A4 give 90mm each. Inset each cell by `--pad` 2mm on all sides. Align the drawing grounds across a row, then the name baselines. Start the number and English name at the left. Add optional italic Sanskrit, then side order, count and phase, then the selected cues and notes. Separate drawing and caption by pad. Wrap every line. Measure the deepest cell to size the row.
- Start the drawing slot at `--print-height` 68mm. Fit the full figure with pad as its air. Use the same pen proportions, with `--print-bone-min` 0.25mm minimum stroke for bones and ground. Printed ticks have `--print-tick` 0.35mm weight, `--print-pitch` 1.8mm spacing and `--print-rise` 3.5mm height. Keep the screen tilt, use pad between groups.
- Free respects the selected column count. For One page and Two pages, test each allowed count, wrapping real copy first. Find the largest common slot that meets the page limit, down to `--print-min` 18mm. Prefer fewer columns on ties. Keep a section start with its first row. Break between rows, repeat section and rounds on continuation pages. Never crop an overlong note. Continue it with its step name. If no fit exists, show the measured page count and offer Free or a change to the included fields. Require that decision before printing.
- Black and white only. Map all type, rules, ticks, right strokes and ruled blue to black. Use `--print-left` for the left limbs and keep the two muscle colours of Anatomy, which a black printer still tells apart by the stripes. Send neutral greys as black-channel tints. Keep the named sides in text. Repeat R and L on the figure key even if the optional practice instruction is off. No blue, interface controls, shadows, printer headers or automatic shrink. Print at actual size.

| Token | Type / lead in pt | Equivalent mm, rounded | Use |
|---|---|---|---|
| `--print-title` | 24 / 28 | 8.47 / 9.88 | Sheet name |
| `--print-section` | 16 / 20 | 5.64 / 7.06 | Section |
| `--print-name` | 14 / 17 | 4.94 / 6.00 | Step number and name |
| `--print-body` | 12 / 15 | 4.23 / 5.29 | All other text, true italic for Sanskrit |

The smallest printed type corresponds to base text at CSS actual size. Show real pages in a keyboard-scrollable viewport on wash with edge and no shadow. Keep the smallest type at least base on screen. When a full page cannot fit, use a window on the page with named pan and zoom controls. As long as whole lines have room, from the first letter to the rounds at the end, center them, however little air is left. Otherwise begin with s4 before the lines. Fit page stops at the readable scale and explains any remaining scroll. Preserve the current step while changing settings. Give the preview a text reading order matching the sheet. Use this same page component in the builder and teaching view.

## Ten screens

Use the frame, state contract and components above at both sizes. Each image captures a particular task. The editor shows an intermediate change to the stance. Origin shows the saved variation after the teacher also moved the arms. Assembly uses short display names such as Tree. The index uses full names.

Every object opens read-only, with Edit as its one primary command. For a Library or received object the first change gives a variation or a full copy its own identity, pins the source and retains the origin line. Until then one line under the title says “Your first change makes your own copy. The original stays.” Personal objects keep their identity on edit or rename. Keep the original visible in comparisons. Use the same review line for a missing pinned drawing, a failed local write or an interrupted export. Say what failed and let the teacher retry that operation. Preserve unfinished work.

### 01 Library

[Phone](mockups/01-library-phone.webp) · [Laptop](mockups/01-library-desktop.webp)

Phone. Put search below the title and mark. Follow with paired Family and Level filters and the two-track index. Filter choices show families and levels 1 to 5. Show matching personal asanas first with Mine in label type. The open button reads both names. Plus or long press opens a sheet picker with recent sheets and New sheet. The sheet index uses a first-row sample and title. Changing tabs preserves each query and scroll position.

Laptop. Full-width search and compact adjacent filters, then five or six tracks. Use the same search order and spelling rules as concept section 10. For an empty result quote the search, offer the three closest names and Clear filters. Announce result changes without moving focus.

### 02 Asana

[Phone](mockups/02-asana-phone.webp)

Phone. Back, Share and Export above the name pair and any origin. Then the stage, 2D / 3D choice, angle strip, family, level, breath, gaze and cues. A horizontal Variations chooser uses sample buttons and names. Edit and Add to sheet sit above the dock. If missing, show “This asana is not on this device” with Import and Library.

Laptop. Put the stage and camera controls left, the reading and actions in the tools column and variations below. Offer Front, Back, Left, Right, 3/4 and Top plus orbit by pointer or arrows in 3D. Load 3D on request. Preserve the angle when switching view or adding to a sheet. A failed view gets Retry. Export offers SVG, PNG and the complete `.pose.yaml`.

### 03 Asana editor

[Phone](mockups/03-asana-editor-phone.webp) · [Laptop](mockups/03-asana-editor-desktop.webp)

Phone. Keep Back, Undo, Redo and Save above the name, origin, stage and angle strip. Hold to see original works by pointer or Space, release restores edits. Give the same comparison a single-press toggle via the keyboard-accessible command menu. Scroll tools independently below. Start from an existing pose, including Start from standing. The image shows Move with Front knee selected.

Laptop. Put title and origin in the toolbar, a broad stage with camera and comparison beneath on the left and a tools column on the right. Use the following tabs on both sizes.

- Move opens first, so the first pull needs no tap before it. It uses the handles and paired commands. Without a part one line says what to do. The list of all parts names the one that is taken, and its commands come right after it. Pulling hand or foot involves its two preceding bones. Hips lower over planted feet. Preserve depth in 2D, switch camera for depth changes. Tap an anchor to release. Floor contact snaps and anchors. Bend / Straighten, Out to the side / In and Turn out / Turn in change five degrees per tap within limits. Move both sides together includes the opposite limb. Show body warnings in a place of their own below the panel, where they move nothing, with Reach down, Let it float or Limit it as appropriate. Never ask whether a figure may differ from its original.
- Choose shows ready variations as samples, then Borrow with Arms, Legs, Upper body or Head and a donor picker. Offer block, strap, wall, chair, bolster and blanket at a useful contact, plus Mirror.
- Precise remembers expansion. Group joint or direction, degree ranges, camera, muscle selection and a labelled YAML field under disclosures. Preserve source errors in place. Details uses fields for name, Sanskrit, cues, breath, gaze, level and note.
- Both editors store changes within half a second, one undo per gesture, redo until another edit. A changed asana is a draft until Save, which opens the list "Save to". Leaving asks nothing and keeps the draft. Discard changes has Undo. A failed write keeps the pending edit visible with Retry. A library original stays unchanged.

### 04 Sheet view

[Phone](mockups/04-sheet-view-phone.webp)

Open a received sheet straight into reading. Stack title, received status, origin, description if present and the commands, below the arrow back. One message with its actions can stand below the commands. The head scrolls away. A sheet with more than one named section has their names as links below the head. Section name left, rounds right.

- A step is a large figure on the ground, then its name, its Sanskrit name, how it is practised in words, cues and note. The name leads to the asana, and so do the figure and everything else of the step. No number and no key to the sides: the page of the asana and Settings explain the colours, and the words say which side is first.
- The ground runs from edge to edge and nothing else parts two steps. A phone has one step in a line, a laptop two, which share their ground. Every figure keeps its own direction of view. One that is seen from above lies on its mat and has no ground below it: the ground of its neighbour ends before it.
- The place is `--step` high for a body that stands. One that lies, sits or kneels has less, in quarters, and both in a line have the room of the higher one.
- Empty sheets say “This sheet has no steps yet” and offer Add asanas for a personal sheet. A step without a figure says why below the ground.

Keep stores an unchanged received item. Edit opens the builder. An owned sheet is changed in place, and any other becomes an independent sheet with the first change. A line above the first section leads to the review of drawings that have changed. Pinned drawings stay put until accepted.

### 05 Sheet builder

[Phone](mockups/05-sheet-builder-phone.webp) · [Laptop](mockups/05-sheet-builder-desktop.webp)

Phone. Undo, Redo and Preview over the editable name, origin and section list. A section has name, rounds stepper and optional source. A step has a grip, thumbnail, number, name and facts. Tap the row to expand in wash with a leading rule. Keep grip, disclosure and selection checkbox separate. Add asanas opens a persistent picker with search, tile pluses, an announced running count and Done. Keep New section and Insert from a sheet available. Empty gives Add your first asana, Start from a ready sheet and Insert from a sheet.

Laptop. Lay out the `--picker` 240px library, flexible ordered list and live page, with space between them. Reserve at least tools width for the list when possible. Let the page fill remaining space and scroll locally. If three readable panes no longer fit, put the live page below the list and keep Preview in the toolbar. On wide screens give the page the largest share. Share sits beside Preview.

- Step controls start with One, Both sides, Left or Right, a duration stepper and Swap / Edit this asana. More exposes breaths or seconds, inhale or exhale, note, camera, Duplicate, Remove and Move commands. Drag across sections or use Move up, Move down and Move to section. Select adds checkboxes and applies the same actions to a group. Announce the resulting position.
- Edit this asana is for the tapped occurrence: Save has that step ticked, and the other steps are in the list with their numbers. Mark an embedded edit with “Only in this sheet”, linked to its scope and Save to my asanas. Swap offers variations, family, then search. Preserve side, duration and note. Clear the custom label.
- Insert from a sheet opens a sheet picker, sections with mixed-state checkboxes above individual steps, then a position choice. Keep source lines and embedded poses. Selecting all and inserting at the end joins the two sheets with the destination title and print choices intact. Each insertion is one undo.

### 06 Origin and remix

[Phone](mockups/06-origin-remix-phone.webp)

Phone. Show Original and Mine in equal comparison tiles. List changes in body text, then the origin trail nearest first, with name, optional author and date. Link only available documents. For a sheet group step differences by added, removed, moved and changed. An empty trail reads “Made from scratch here.” Go back to the original is an outlined command. Clearing a variation's changes offers Undo.

Laptop. Comparison left, trail and actions in the tools column. Review newer drawing shows the pinned and proposed drawings at identical size. Apply variation changes to the proposal for review, show the body check there and offer Use new or Keep for each. A new received original leaves a personal copy alone. Compare with mine leads to the differences and Insert from a sheet.

### 07 Share and import

[Phone](mockups/07-share-import-phone.webp)

Phone. Share fills a dialog with title, a sample section, figures, sides and counts, an inventory and Include notes checked. Recalculate both inventory and size on change. State who can read the link. Put Send link first, Send file second. Above the concept's complete link limit, explain “This sheet is too large for a link. Send the file instead.” Show only Send file. Use the system share dialog where supported. Expose Copy link and Download as direct commands. Check native file sharing capability before offering it. Preserve full file contents.

Laptop. Center the same dialog. Import from My work offers file, text and link on both sizes, plus drop on laptop. Start with those instructions. Preview contents and show a decision row per object. One format version only. Reject the entire input on any format mismatch with one message, “This was made with an earlier asanakit and cannot be opened here.” A malformed document gives a specific reason and leaves storage unchanged.

- New item, add. Exact match or a known earlier revision, skip with an explanation. Unchanged received item, offer Replace selected and Keep both. A backup containing the current revision in its history can replace it directly.
- When both changed, show paired samples and differences, Keep both selected, Keep mine and Take theirs. Stack pairs on narrow screens. Offer Do the same for all. Keep both adds a named received copy with origin. Take theirs retains the displaced revision in history. Finish with one summary and focus the received object.

### 08 Print preview

[Phone](mockups/08-print-preview-phone.webp) · [Laptop](mockups/08-print-preview-desktop.webp)

Phone. Window onto the real page first, zoom tools then Fit to choices, paper and orientation selects, asanas per row, style, checkboxes and footer field. Scroll controls above a reserved Print, PDF, PNG and Files action bar. Free enables manual selection from two through eight asanas per row. Automatic fit reports its chosen count. Include Sanskrit, breaths and sides, numbers, cues and notes independently. Changing style here names an explicit sheet preference.

Laptop. Put page stack left and tools right with output actions at the bottom. A sheet file includes all poses in `.sheet.yaml`. PDF retains vectors and PNG produces one image per page. The preview, printed result and files use the same pinned data. Make errors local to the action and keep settings. Empty reads “Nothing to print yet” with Add asanas.

### 09 My work

[Phone](mockups/09-my-work-phone.webp)

Phone. New sheet and Import, then search, backup age with Back up now and Sheets / Asanas / Collections tabs. Rows have a cover, name, changed date or received status, optional source and chevron. Most recently changed first. A collection opens a named list of sheets and asanas. Use the same object rows, check picker for membership and a field for the collection name. Share the collection as one `.asanakit.yaml` file. Keep Recently deleted beneath the list. A line above the rows has the number of objects at the left and Select at the right. Select turns the rows into check rows with Delete and Done in that line. An empty tab says what it is for and where to begin. Back leads Home.

Laptop. Keep lists to reading width and move backup status and file actions into the tools column. Show a review line after ten changed objects or thirty days without backup. Include objects, history identifiers and settings in the backup. Expose the last twenty revisions on the object with dated rows and Restore. Deleted items retain Restore for thirty days. On first creation in iPhone Safari show the two illustrated home screen steps and Not now before writing. If deferred, keep the backup warning until a backup succeeds.

### Home

Phone. Continue first: a figure on the left, standing on a ground from edge to edge, with the name and one fact beside it. Then New sheet with the ways to My work, then Series: three figures on one ground each, with the name and the number of steps below. Import and Recently deleted close the page. A first visit has Start your own in the place of Continue.

Laptop. Continue in two columns and Series in three. All figures of a line stand on one ground.

### 10 Settings

[Phone](mockups/10-settings-phone.webp)

Phone. The icon at the top right opens Settings with Back. Figure style is a single radio group. Each full-width row has a well, name, optional Default label and a real Warrior II sample on the right. Order is Hand-drawn (`stick`, default), Ruled (`blueprint`), Outline, Solid and Anatomy. Keep the same solve, size, camera and ground. Default identifies Hand-drawn even when another radio is checked. Below, use paired choices for A4 / Letter and Right / Left under New sheets.

Laptop. The group occupies the reading column with new sheet choices in tools. Selection stores immediately on this device and travels in backup. Keep the last confirmed value on a failed write and show Retry. Style governs every figure outside a sheet, and a new sheet gets it. A sheet keeps its own style for every recipient, and one that names none is hand-drawn. Use A4 and Right as initial choices. Tuesday beginners explicitly starts Left. Changes to paper or start side apply only to new sheets.

## Words a teacher would use

Lead with the verb on a command. Use the teacher's name for a body part. Say which object will change and how to recover. Reserve technical names for Precise. These are literal strings, apart from the query, object names and measured quantities.

| Moment | Copy |
|---|---|
| Change anything | Edit |
| Before the first change | Your first change makes your own copy. The original stays. |
| The same for a series | A series of the Library. It stays as it is. |
| Whose it is | Your variation / Your copy of Sun Salutation A / Your sheet / Draft / Shared with you |
| The same in a tile or a small row | Yours |
| Beside it | View original |
| Edit on a series that has a copy | You have a copy of this series already, 'Morning'. Open your copy / Make another copy |
| Add a pose | Add to sheet |
| Borrow steps | Insert from a sheet |
| Scope | Only in this sheet |
| Compare | Hold to see original |
| Empty search | Nothing called 'xyz'. |
| After a nudge | Left knee, bent less, 45 degrees. |
| Body warning | The left hand no longer reaches the floor. |
| Share | Anyone who has the link can read it. |
| Storage error | Studio could not store this change. Keep this page open and retry. |

## Image review

Counted from the hand-drawn direction, including generations before the interruption. The image numbers match the files. **Use the written rules and engine output whenever they differ.** Raster lettering, tones, tap areas, page scale and camera positions are approximate. Set all strings from data and all measurements from the tokens. Reserve full hit areas even when the pictured box is smaller. Some secondary drawings omit the separate R and L key. Include it throughout.

| Image | Tries | What the builder should correct |
|---|---:|---|
| 01 phone | 2 | Some knees have small gaps. Align the four ground and name baselines within each row. |
| 01 laptop | 3 | The mark has four strokes. Use five. Downward-Facing Dog overlaps the head and lacks its side key. |
| 02 phone | 2 | Camera rows look shallow. The variation is oversized and lacks its side key. |
| 03 phone | 1 | Shoulder dots are too close for separate targets. Use the cluster selector. The adjacent joint picker is missing. |
| 03 laptop | 3 | Handles run large, ankle strokes break and the left shoulder tone crosses the spine. Add the joint selector. |
| 04 phone | 2 | Top actions are shallow. The description and separate side keys are absent. Keep written counts and allow wrapping. |
| 05 phone | 2 | Thumbnails run large. The first step omits its tally. Floor contents and Select are outside this example. |
| 05 laptop | 1 | Page content looks smaller than base. Use the scrollable page. The preview surround is too warm and the library samples too tall. |
| 06 phone | 2 | The comparison poses sit at slightly different scales. Angles shown in text are illustrative. Read them from the solve. |
| 07 phone | 2 | The two grounds touch and the marks sit above the facts. Separate the drawings and align the counts. Only the sending state is pictured. |
| 08 phone | 2 | The upper page is compressed sideways. Preserve physical aspect and pan. The remaining options and pan controls are missing. |
| 08 laptop | 1 | The page appears to cast a shadow. Remove it. The controls are wide and the automatic column count looks editable. |
| 09 phone | 1 | Covers are taller than thumb size. The backup reminder needs the review treatment. The line with the count and Select is missing. |
| 10 phone | 3 | The left thigh is too dark in Ruled and Solid. Muscle shading is faint. Give the lower choices control height. |
| 20 paper | 3 | Paper crop and margins are approximate. Some foot ends are short and the side keys are missing. Use the measured page. |
| 21 plate | 3 | Chair looks wide. Tree opens too far in profile. Ruled has one tone and the Solid thigh is dark. Some grey strokes merge in projection. Use the real cameras and side inks. |
| 22 poster | 2 | Tiny gaps at the ankle and knee. Keep joints connected. The sample is a poster without controls or a side key. |
| 23 icon | 1 | The fine arm can fade when reduced. Check the exported pen weight at actual installation sizes. |

## What I did not check

- A teacher using these layouts between classes or reading them from the mat.
- Physical rulers, ink spread, printer margins or photocopy contrast on A4 or Letter.
- Runtime font failure, actual touch areas, keyboard and screen reader behavior, double zoom, wake lock or home screen installation in a built Studio.
- Exact joint angles or contacts in generated art against the 3D solve.
- Device sharing, import conflicts, offline storage, printed PDF parity or page fitting in the future implementation.
- Platform icon masks and small-size rasterization.
