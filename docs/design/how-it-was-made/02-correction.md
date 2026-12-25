# Correction from the owner: the figure

The owner saw your first images and rejected the figure, in his words:

"the asana must use the typical asana stick figure, not these kind of stick figures! traditional asana stick
figures, those are good! must look slightly hand-drawn as default and then different options in settings!"

"Those are good" refers to the first attached image (`out/design-refs/owner-says-these-are-good.png`): two
library cards from the wireframe, drawn by the asanakit engine in its `stick` style. The second attached image
(`out/design-refs/traditional-stick-figures.png`) shows twelve more figures in that same style, and the third
and fourth are single figures at full size. Study them before you generate anything.

What was wrong in your images: the heavy, rigid, geometric figure with a filled black head, square shoulders
and hips, and flat bar feet. It reads as a pictogram. The owner wants the figure yoga teachers know from
hand-drawn class notes.

## The figure, as it must be from now on
- A fine pen line, slightly irregular, as if drawn by a calm hand. Thin: about 1 to 1.5 percent of the
  figure's height. Round line ends.
- The head is a small open oval, outlined, never filled black. A short neck line.
- One line for the spine. A short shoulder line and a short hip line, the limbs hang from their ends.
  Limbs are single lines with a visible bend at elbow and knee. Small simple strokes for feet. No hands.
- The far side of the body is drawn in grey, the near side in black.
- The ground is one thin, slightly wavy pen line under the figure.
- Light and airy on the surface: plenty of white around the figure. The figure is small ink on paper, not a
  logo.
This look is the default everywhere: library cards, asana view, editor, sheet, print.

Your typography, colour, spacing and the breath-stroke idea may stay if they still fit a hand-drawn figure.
Check that they do: heavy black display type next to a fine pen figure must not crush it. Adjust weights and
sizes until the figure is the calm centre of each screen. Decide, and write down why.

## Settings: other figure styles
The hand-drawn figure is the default. Other looks are options the teacher picks in a settings place, and the
choice applies to the screen and to print. Design this:
- A Settings screen (phone), reached from My work, with "Figure style" as its main part: each style shown
  as a small real preview of the same asana, one selected. Styles: Hand-drawn (default), Ruled (exact
  straight lines, the engine's `blueprint`), Outline (a body outline), Solid (a silhouette), Anatomy (muscles
  shaded). Further settings the concept implies (paper size A4 or Letter, start side) may sit below.
- Add it as mockup `10-settings-phone.webp` and specify it in the README like the other screens.
- The figure sheet (`21-figure-sheet.webp`) now shows the default hand-drawn figure in six asanas, front and
  side, and below it one asana in each of the five styles.

## What to do now
- Your rejected images were moved to `out/design-originals/rejected-rigid-figure/`. Do not reuse them.
  `docs/design/mockups/` is empty again. `docs/design/tokens.css` is still there: revise it as needed.
- Generate every image of the original brief again with the corrected figure, plus the settings screen. Use
  the attached engine renders as the visual reference for the figure in every image request, and describe the
  figure the same way each time. After each generation open the image and compare the figure with the
  reference: if the head is filled, the line is heavy, or the body is geometric and rigid, regenerate.
- Everything else in the original brief still holds: the deliverables, the hard limits, the file names, WebP
  copies, stripped content credentials, the README and tokens, the final message.
