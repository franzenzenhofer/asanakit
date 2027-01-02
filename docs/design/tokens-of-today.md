# The tokens of today and their new names

For E17-11. E17-12 changes `tokens.css` by this table and takes this file away. What is not named keeps its name and its value.

## Colours

| Today | New | New value | Why |
|---|---|---|---|
| `--paper` #ffffff | `--paper` | #fafaf9 | The ground of every screen |
| `--card` transparent | `--card` | #ffffff | A thing that lies on the ground, and every control that is not filled |
| `--ink` #111111 | `--ink` | #1c1b1b | Also everything chosen, ticked, on or current |
| `--soft` #555555 | `--soft` | #5f5c5a | Text that only explains |
| `--wash` #f2f2f2 | `--well` | #efedea | Pressed, switched off, the ground of a segmented row |
| | `--off` | #6b6764 | Word and glyph of what cannot act yet |
| | `--edge` | #8b8783 | The line of a control. Today this name is a whole border |
| | `--line` | #e6e4e1 | Between two rows of one card |
| `--green` #246440 | `--red` | #c4261a | The main button, "Yours", Saved and the logo. Ticks and the current tab become ink |
| `--green-down` #184a2e | `--red-down` | #98190f | The main button while pressed |
| `--error` #a11616 | goes | `--ink` | An error is an icon and a sentence; a wrong field has the chosen line |
| | `--veil` | ink at 32 percent | Over the page, behind a bottom sheet |

## Lines, corners, shadows

| Today | New | New value |
|---|---|---|
| `--edge` 1.5 ink | `--outline` | 1.5 `--edge` |
| `--card-edge` none | goes | a card has its shadow alone |
| | `--chosen` | 2 ink |
| | `--between` | 1 `--line` |
| `--focus` 2 ink | `--focus` | 2.5 ink, `--gap` 3 away |
| `--rule` 3, `--stroke` 2, `--pen` 1.5, `--hair` 1 | `--stroke`, `--pen`, `--hair` | `--rule` goes: what it marked has `--stroke` |
| `--radius` 0 | `--corner` | 24: card, pill, notice |
| | `--corner-bar`, `--corner-over` | 34 tab bar, 32 bottom sheet |
| `--card-shadow` none | `--lift` | 0 1 2 at 6 percent, 0 8 24 at 7 percent |
| | `--lift-main`, `--lift-bar` | 0 8 20 red at 25 percent; 0 -8 24 at 7 percent |
| `--elevation`, `--flat` | goes | `0` is written as 0 |

## Type

| Today | New | New value |
|---|---|---|
| `--title` 40 / 43, small 34, laptop 48 | `--title` | 34 / 38, small 30, laptop 40, spaced by `--space-title` .04em |
| `--section` 30 / 35 | `--section` | 26 / 30, spaced by `--space-section` .035em |
| `--name` 24 / 29 | `--name` | 22 / 26 |
| `--sanskrit` 21, small 20 | `--sanskrit` | 21, in a row `--sanskrit-row` 20 |
| `--cue` 22 / 30 | `--cue` | 21 / 29 |
| `--body` 18, `--label` 17 | the same | sans 18 and 17 |
| `--action` sans 18, 600 | `--word` and `--strong-label` | serif 21 on a button; sans 17, 600 for the chosen segment and the action of a toast |
| | `--word-tab`, `--facts`, `--wordmark` | serif 20; sans 16; serif 24, spaced by `--space-wordmark` .09em |

## Sizes

| Today | New | New value |
|---|---|---|
| `--top` 64, laptop 84 | `--top` | 56 everywhere |
| `--mark` 32 | `--mark` | 28 |
| `--gear` 28 | goes | every icon is `--icon` 24 |
| `--dock` 56 | `--tab-bar` | 104 with the safe area. `--dock` stays for the foot of the old editors until E17-20, E17-23 and E17-26 |
| `--control` 52 | `--control` | 48; `--field` 54, `--beside` 52, `--main` 70 |
| `--well` 26 | `--tick` | 30 |
| `--safe`, `--hit`, `--side`, `--s1` to `--s16`, `--page`, `--reading`, `--bleed`, `--half` | the same | |
| `--state-time` 120 ms | `--press-time` | 120 ms, and `--over-time` 200 ms. Both 0 when the system asks for less motion |
| `--instant`, `--phone-*`, `--laptop-*` | goes | nothing uses them |
| `--cover-limit` 45% | `--painting-limit` | 356px, at most 45 of 100 parts of the height |

## Until their screen is built anew

`--filter`, `--tools`, `--picker` (E17-26), `--thumb`, `--sample`, `--tile`, `--tile-wide` (E17-18, E17-25), `--step`, `--stage`, `--stage-wide` (E17-20), `--picked`, `--joint`, `--anchor`
(E17-23a), `--tick-height`, `--tick-width`, `--tick-pitch`, `--tick-rise`, `--tick-group`, `--tick-groups` (E17-25), `--left`, `--ruled-right`, `--ruled-left` (E17-21).
The values of figures (`--bone` to `--ground`, `--ruled`, `--working`, `--stretched`) and of paper (`--print-*`, `--a4-*`, `--letter-*`, `--margin`, `--gutter`, `--pad`, `--page-rule`) do not change.

## Rules that the new design overturns

| Rule of today | New |
|---|---|
| Logo and settings on every screen | Three bars. A place has logo and settings, a page has its way back, logo and More, a task has its way out and no logo. E17-15a |
| No dark ground but the filled button | Also a toast, a chosen chip, a tick and a switch that is on, and a view that is on. E17-12 |
| No question for motion | One: the tokens set both times to 0 when the system asks for less. A style sheet and a script still never ask. E17-12 |
| One accent, green, for button, tick and current tab | Red with four places, each named in a test. E17-12 |
| Square corners, no shadow, a ground line from edge to edge | Cards with one corner and one shadow. The ground line stays where the engine draws it. E17-12, and E17-17 to E17-25 for each screen |
| Words on controls in sans, 600 | Serif 21 on a button, serif 20 on a tab. E17-12 |
