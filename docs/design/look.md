# The look (decided by the lead, 2027-01-01)

Base: direction B of the three mockups of 2027-01-01. Changed by these decisions, which win over the mockups:

1. **Ground line.** From direction A: where figures stand one under another (series, Continue) and on the asana page, the ground line runs the full width of the screen
   and is the only separator. In rows of three small figures the row shares one line.
   It is the floor seen from eye level: a figure whose camera looks down on the floor lies on its mat, as the engine draws it, and has no ground line in its place.
2. **Accent: deep leaf green**, start from #246440. Not madder: in this app red says "this muscle works" and blue "this muscle is stretched", and an error is red. Green is used for
   the one filled button, ticks and the current tab. Nothing else.
3. **Type.** Names, titles, section names and the teacher's cue in a book serif with true italic and full diacritics (EB Garamond to be tried first, Source Serif 4 as the other candidate;
   both under the OFL). Controls, numbers and notes in Source Sans 3. No text below 16 px; a Garamond looks small, so its smallest size is 20 px.
4. **Figures always from the engine**, never from the mockups, hand-drawn style, one drawing and one direction of view for an asana at every size.
5. **Switches** under the figure: "Muscles", "Back view", "3D" ("Back" alone reads like the way back). They must not look like the checkboxes of "Save to".
6. **White** #fff as the ground. More space than in the mockups where a choice is open.
7. **Wordmark** "asanakit" in the serif, lower case, with a small drawn mark before it. The mark is an SVG made from the engine's own pen: try a seated figure of three or four
   strokes on the ground line; it has to be readable at 24 px and as an app icon.
8. Save is not stretched over the screen on a laptop; text and figures keep a reading width there, and a series uses two columns.

Never: lotus, om sign, mandala, chakra colours, gradients, watercolour, photographs, lettering that imitates Sanskrit, shadows, boxes round everything, pill-shaped buttons, numbered labels, slogans.

## What the prototype decided (E12-01)

The ways between the screens, with pictures, are in [flow.md](flow.md).

- **Serif: EB Garamond**, compared with Source Serif 4 on four screens at the same sizes. Its thin strokes sit well beside the pen line, the italic is a true one, and the marks
  in Utthita Trikoṇāsana and Vīrabhadrāsana are clean. It is narrow: "Warrior II, hand on the hip" takes two lines in the grid of a phone, where Source Serif 4 takes three. Source
  Serif 4 is easier to read at 20 px and is the one to take if that size proves too small on a real phone.
- **Mark: the seated figure from the front.** Head, one stroke from knee to knee over the shoulders, two crossed shins, the ground. It reads as a person who sits at 24 px and fills
  the square of an app icon. Not chosen: the boat, which reads as a letter V at 24 px, and the downward dog, which looks like an eye in a pyramid.
- **Logo and settings icon on every screen**, by order of the owner: also in the editor, in the list "Save to" and in every list to choose from. The logo leads Home.
- **The tabs of a laptop stand beside the logo**, on every screen. A phone has them at its lower edge, on Home and Asanas alone.
- **Line width.** The engine lets the line grow with the figure, which gives more than 4 px on the page of an asana. It is to grow more slowly: from 1.3 px in a small picture to
  about 3 px in a large one.
- **Muscles** are shown on the style Anatomy, an outlined body. Patches on a single line are hard to read.
- **Names of asanas are underlined** in lists, because nothing else shows that they can be tapped.

| Measure | Phone | Laptop |
|---|---|---|
| Edge of the page | 20 px, 16 px below 360 px | 48 px, content at most 1200 px wide |
| Bar at the top | 64 px | 84 px |
| Title | 40 px serif, 34 px below 360 px | 48 px |
| Section | 30 px serif | the same |
| Name in a list | 24 px serif, its Sanskrit 20 px italic | the same |
| Controls, text | 18 to 20 px Source Sans 3 | the same |
| Facts and hints | 17 px Source Sans 3, #555 | the same |
| Filled and outlined button | 52 px high, edge 1.5 px, square corners | the same |
| Between two sections | 64 px | the same |
