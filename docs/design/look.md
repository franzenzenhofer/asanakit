# The look

What every screen of the Studio is made of: its measures, type, colours, logo and painting. How it behaves and which words it has is in [flow.md](flow.md), what Save does in
[save.md](../concept/save.md), and how a figure and a printed page are drawn in [README.md](README.md). The values are in [tokens.css](tokens.css).

Quiet paper, white cards with one shadow, ink for everything that is chosen, and one red button with its word: the thing to do now.

## Measures

In px, for a phone. A laptop has the same unless it says so.

### Frame

| Thing | Measure |
|---|---|
| Edge of the page | 20; 16 below 360; laptop 48, content at most 1200 |
| Top bar | 56 high, below the safe area; controls in it 44 |
| Tab bar | 104 high with the safe area, corners 34 at the top, three words in one line |
| Dock | Paper, full width, from 8 above its buttons to the lower edge; a fade of 24 above it and nothing else. 28 from its words to the lower edge, or the safe area if that is more |
| End of a scrolling page | a space as high as the dock and the fade, so the last thing can stand free |
| Bottom sheet | corner 32 at the top, no handle bar, veil ink at 32 percent; a row of 44 with Close (X) left and its title in the middle; at most 92 of 100 parts of the height, its list scrolls and its main button stays |
| Bottom sheet on a laptop | the same, 560 wide and never wider than its pane, in the middle of it, standing on the lower edge; beside a sheet the asana has 440, so there it is 440. The veil lies over the whole window |
| Two panes | from 1200 on: sheet left, asana right, 440 wide, gap 44 |

### Controls

| Thing | Measure |
|---|---|
| Main button | 70 round, glyph 28, stroke 2, word below at 7. Its own shadow: 0 8 20, red at 25 percent |
| Main button above the keyboard | a red pill, 52 high, glyph 24 and word side by side, 12 above the keyboard, in the middle |
| Button beside the main button | 52 round, glyph 26, word below at 9 |
| Round button (views, stepper, arrows) | 48, glyph 22; the four views have their word below, sans 16 |
| Round button in the top bar | 44, glyph 24, no line: the bar is its ground |
| Pill button | 48 high, inset 24; 44 high, inset 20 in the top bar |
| Chip | 44 high, inset 17, gap 8 |
| Segmented row | 48 high, inner 40, ground Well, line Edge |
| Field, search | 54 high, inset 20, text 18; a name in a field is serif 24 |
| Field of several lines | corner 24, inset 14 and 20, at least 92 high |
| Tick | 30 round, ring 1.8 Edge |
| Switch | 54 by 32, knob 26. Off: ground Well, line 1.5 Edge, knob Edge. On: filled ink, knob white |
| Slider | rail 6, thumb 28 with Edge line |
| Joint in the editor | ring 16, line 2.5 ink; planted: a filled ink square of 14; chosen: filled ink, 30; a good place: dashed ink ring, 30. All 44 to the touch |
| Menu row | 54, text 18, icon 22 |
| Touch | 44 at least for everything, 8 between two targets |

### Things

| Thing | Measure |
|---|---|
| Card | corner 24, the one shadow: 0 1 2 at 6 percent and 0 8 24 at 7 percent of rgb 40 30 25 |
| Tile of an asana | two in a row, gap 16, figure 128 high, 106 when the tile has a tick, name under it. Laptop: four in a row in one pane, three beside an open asana |
| Row of a step | 84 at least, figure 92 by 72, name and facts beside it; at twice the text size figure above, words below |
| Sheet card | figures 72 by 66, up to four (three below 360), name below |
| Dot "yours" | 10 beside the word, 12 in the corner of a tile, 14 from top and right |
| Toast | 58 at least, corner 29, 20 from the sides, 12 above the dock, 30 above the edge where there is no dock, text 17 |
| Notice | a card with Edge line, icon 24, one sentence in sans 17, one or two pills below it, inset 18 |
| Key of the muscles | a card with two rows, sample 26 by 16 |

### Lines and states

| State | Look |
|---|---|
| Control that is not filled | line 1.5 Edge |
| Chosen thing (tile, tick tile, segment, field that is typed in) | line 2 ink, on the edge |
| Chosen chip, view button that is on, tick, switch on | filled ink, white glyph or word |
| Current tab | ink, with an ink line of 22 by 2 under its word |
| Focus from the keyboard | ring 2.5 ink, 3 away from the edge, paper between |
| Pressed | main button Red down, others Well; scale .97 |
| Cannot act yet | ground Well, word and glyph #6b6764, no shadow. The screen says what to do |
| Working | the glyph becomes an open ring; the word says "Saving" |
| Card that is only looked at or opened | the shadow alone |
| The one card of the start screen | a button: shadow and Edge line |

### Icons

From **Lucide** (ISC), taken from its package at build time, only those used. Box 24, stroke 1.6 (2 inside the main button), round ends, no fill. Its licence stands in About. Four are our own: Save, Saved and Back view, because Lucide lacks them, and Asanas.

A circle of radius 1 in a Lucide icon is a dot. At stroke 1.6 it would show a pinhole, so it is filled. Otherwise only the heads in Back view and Asanas and the dots of Save are filled.

| Icon | Drawing |
|---|---|
| Save | our own: three lines, a dot before the first two, a plus before the third. The plus is 9 by 9 at glyph 26, line 2, with 3 of air before its shortened line. Saved: the same with a tick of that size in place of the plus, red on white |
| Muscles | `biceps-flexed` |
| Back view | our own: head and shoulders in outline, head filled, one stroke for the spine |
| 3D | `box` |
| Other side | `flip-vertical-2`: left and right at an upright axis. `flip-horizontal-2` turns top and bottom and is wrong here |
| Asanas | our own: Warrior II from the points of the engine, limbs line 2, head filled, on a ground line of 1.6. Tried at 24 beside Home: it reads at once. Tree Pose and Mountain Pose with raised arms close to a blot |
| Home, Settings | `house`, `settings` (the wheel) |
| Back, Open, Close, More | `chevron-left`, `chevron-right`, `x`, `ellipsis` |
| Undo, Redo | `undo-2`, `redo-2` |
| Edit, Share, Print | `pencil`, `share`, `printer` |
| Add, Less, Done, Search | `plus`, `minus`, `check`, `search` |
| Swap, Delete and Remove, Make a copy | `arrow-left-right`, `trash-2`, `copy` |
| Download and Back up, Restore, Copy link | `download`, `archive-restore`, `link` |
| Note, Rename, Select | `sticky-note`, `text-cursor-input`, `circle-check` |
| Drag a step; Move up, Move down; Move several | `equal`; `arrow-up`, `arrow-down`; `arrow-up-down` |
| Earlier versions, Screen stays on, By numbers | `history`, `sun`, `hash` |
| Notice, From a sheet and text, Picture | `triangle-alert`, `file-text`, `image` |

### Motion

Press 120 ms. A bottom sheet and a toast 200 ms. Nothing else moves. None at all when the system asks for less motion.

## Type

| Use | Face and size |
|---|---|
| Title of a page | serif 34 / 38, spaced 0.04 em; 30 below 360; laptop 40 |
| Section | serif 26 / 30, spaced 0.035 em |
| Title in a task bar or a bottom sheet | as a section |
| Name in a card or row | serif 22 / 26, not spaced |
| Sanskrit | serif, true italic, 21 under a title, 20 in a row, soft ink, `lang="sa-Latn"` |
| Cue | serif 21 / 29, ink |
| Word of a button, of the main button | serif 21, ink, not spaced; a tab 20 |
| Wordmark | serif 24, spaced 0.09 em, everywhere the same |
| Controls, chips, fields, menu | sans 17 or 18 |
| Facts, marks, hints | sans 16, soft ink; judged on a real phone. 17 if it is too small there |
| Strong | sans 600, for the chosen segment and the action in a toast |
| Smallest anywhere | 16 |

Spacing only from 26 up and in the wordmark. Words on controls are ink, never soft ink. Names break between words, never inside one, and never shrink; what is below moves down.

**At twice the text size.** All text doubles except the wordmark, the keyboard, and the words under round buttons: in the dock, the tab bar and the foot of a bottom sheet they grow to 26 at most, with at least 16 between two of them. Heights become least heights. What stood side by side and does not fit goes one under the other: the rows of a step, label and stepper, the two or three parts of a segmented row, the two columns of tiles. The figures keep their size.

When the files of the two typefaces do not load, show “Studio could not load its typeface.” and Retry. The words are drawn as outlines, so that they do not need what is missing.

## Colours, one meaning each

| Name | Hex | The one meaning | On paper |
|---|---|---|---|
| Paper | #fafaf9 | the ground of every screen, the start screen too | |
| Card | #ffffff | a thing that lies on the ground | 1.04 |
| Ink | #1c1b1b | text, icons, figures, and everything chosen, ticked, on or current | 16.5 |
| Soft ink | #5f5c5a | text that only explains. Never a control | 6.3 |
| Edge | #8b8783 | the line of a control that is not filled; line and knob of a switch that is off | 3.4 |
| Line | #e6e4e1 | between two rows of one card | |
| Well | #efedea | the ground of a segmented row, pressed, switched off | |
| Red | #c4261a | the one thing to do now (main button), and "yours" (dot, Saved) | 5.5; white on it 5.8 |
| Red down | #98190f | the main button while pressed | |
| Working | #d1495b | a working muscle, inside an outlined figure only | |
| Stretched | #3d7ea6 | a stretched muscle, always striped | |
| Left | as the engine has it | the left arm and leg of a figure | |

Gone: every tint of red, a red for errors, green.

**Red has four places:** main button, mark "Yours", the glyph Saved, logo.

1. At most one main button on a screen, at every width. None where there is no one next thing: Settings, search, a chooser with nothing ticked.
2. The dot always has the word "Yours" where a line of text has room. Alone only in the corner of a tile. The chip "Yours" has it too. Never on a figure that shows muscles.
3. A list whose heading says "Your ..." has no dots. A page has its mark even when its name begins with "Your copy of", because the mark is always at the same place, directly under the names.
4. "Save to" has no dots: every sheet in it is her own.
5. Delete and Remove are ink. An error is an icon, a sentence in ink and one button. A wrong field has the line 2 ink and the sentence under it.

## The logo

White person who sits before the whole red dot, two open arms, deep notch between the knees. Its shape is in `apps/studio/src/ui/mark-shape.ts`, and `npm run studio:pictures` makes the icons of it.

| Part | Measure, of the width of the dot |
|---|---|
| Opening between arm and body | 8 to 12 of 94, from the lap to the elbow |
| Notch between the knees | 8 of the 45 that the body is high |
| Knees, shoulders | 71 and 33 of 100 parts |
| In the bars | 28, 8 before the word; none in the task bar |
| Below 20 | the form without openings |
| App icon | red to the edges, the figure in the middle 63 of 100; the same file serves as maskable icon |

## The painting

One file, `apps/studio/src/screens/home/painting.webp`, at most 120 kB, no metadata. It is laid on the paper by multiplying, so its white becomes the paper.
