# Job: the visual design of asanakit Studio

You are the lead designer. Your work decides how a web app for yoga teachers looks and feels. After you,
another AI (Claude Opus, on another machine) builds the app from your files alone. It never sees this
conversation, so everything it needs must be in the files you write.

The owner's wish, in his words: "the ultimate app design that will win awards", and it must be made with
image generation. So the heart of this job is a set of generated mockup images, and around them a written
design system precise enough to build from.

## Read first
Work in `~/dev/asanakit`. Read, in this order:
1. `~/.claude/reference/agent-brief-rules.md` - the house rules. They bind you. The
   sections "Commands", "Pages, charts and UI", "Writing" and "Reporting back" matter most here.
2. `docs/concept/studio.md` - the product concept: who the app is for, the objects (asana, variation, sheet,
   collection), the remix rules, the nine screens (section 6), accessibility (section 10). The design serves
   this concept. Do not change what the app does; decide how it looks and feels.
3. `docs/concept/studio-wireframe.html` - the nine screens as a plain wireframe. It shows content and flow
   only. Its look is a placeholder: do not copy it.
4. `~/.claude/skills/no-slop-ui/SKILL.md` and its
   `references/banned-patterns.md` - the patterns that make an interface look machine-made. Avoid all of them.
5. The images in `out/design-refs/` (also attached to this message): real output of the asanakit engine
   today. Two styles (`stick`, hand-drawn; `blueprint`, ruled) in five poses, and one printed sheet. The
   figure is a 21-bone skeleton seen through a camera; grey limbs are the far side of the body.

## Who it is for
A yoga teacher, usually on a phone between classes, sometimes on a laptop at home. They find an asana, bend
it into their own variation, put asanas into a practice sheet, borrow parts of a colleague's sheet, and
print one page to lay next to the mat. They are not technical. The printed sheet is the thing they hold in
their hands, and the figure is the thing they look at all day. Those two deserve the most care.

## What winning looks like
Awards go to work with one clear idea carried through every screen, not to decoration. Find that idea in
the subject itself: a drawn body, a breath count, a sheet of paper. Then be strict with it. A jury member
who sees one screen for three seconds should remember it, and a teacher who uses it for a year should never
be slowed down by it. Calm, exact, confident. If a choice feels like the easy default of an AI-made
interface, it is the wrong choice.

The hard limits (the owner's standing rules, they are not negotiable):
- Light only. White or light backgrounds on every screen. No dark theme, no dark mode, no dark hero.
- No text below 16 px anywhere, labels and captions included. If it does not fit, change the layout.
- No hover styling at all. Links are black and underlined. Keyboard focus rings stay and are designed.
- No reduced-motion variants. Motion, where you specify it, is one path.
- No donut charts. No gradients, glass panels, glow, eyebrow labels, KPI-card grids, emoji as icons.
- Touch targets at least 44 px. Text contrast at least 4.5 to 1.
- Never em dashes or en dashes in any text you write; use a plain hyphen.

## What to deliver
All in `docs/design/` (create it). Touch nothing else in the repo except `out/` (which git ignores). Do not
commit, do not push; the lead reviews and commits.

1. **Mockup images, made with your image generation tool.** This is required, not optional.
   - The nine screens of concept section 6 as phone mockups (portrait): Library, Asana, Asana editor, Sheet
     view, Sheet builder, Origin and remix, Share and import, Print preview, My work.
   - The four screens where a laptop changes the layout, as desktop mockups: Library, Asana editor, Sheet
     builder, Print preview.
   - One printed sheet on paper (A4 portrait), as the teacher holds it.
   - One figure sheet: the look the engine's figure should have in this design, shown in six different
     asanas, front and side. This is art direction for the engine team; keep it a figure that a program can
     draw from a skeleton (lines, simple volumes, at most two tones).
   - One key visual that carries the idea of the whole design, and one app icon.
   Use real content from the concept and the wireframe (asana names with their Sanskrit, sheet titles,
   breath counts), never placeholder text. Give each screen as a flat, straight-on screen image without a
   device frame, perspective or props, so it can be measured.
   After each generation, open the image and look at it. Regenerate when text is garbled or unreadable, a
   figure has the wrong number of limbs or an impossible body, a hard limit is broken, or it drifts from
   your own design system. At most three tries per image; keep the best and say in the notes what is still
   wrong with it. Consistency across screens matters more than any single screen: settle the system first,
   then describe it the same way in every image request.
   Save the originals as PNG in `out/design-originals/`. Put a WebP copy (`cwebp -q 86`) of each kept image
   in `docs/design/mockups/`, named `01-library-phone.webp`, `01-library-desktop.webp`, and so on,
   `20-print-sheet.webp`, `21-figure-sheet.webp`, `22-key-visual.webp`, `23-app-icon.webp`. Strip content
   credentials from every file you keep (`exiftool -jumbf:all= -c2pa:all= -overwrite_original <file>`, and
   check `grep -l -a -i c2pa docs/design/mockups/*` prints nothing).

2. **`docs/design/README.md`: the design system, written to be built from.**
   - The idea in three sentences, and the principles that follow from it (each with the choice it rejects).
   - Colour: every colour with its hex value, its role, and its contrast ratio against the surface it sits
     on. How the left and right side of the body are told apart.
   - Type: the typefaces (free licences only, self-hostable; name the licence), the scale in px with line
     heights, how Sanskrit with diacritics (Vīrabhadrāsana, Śavāsana) is set.
   - Space and layout: the spacing scale, grid, radii, borders, elevation, breakpoints, the phone and the
     laptop frame.
   - Components: every component the nine screens need, each with its anatomy, sizes, states (rest,
     pressed, focus, selected, disabled, busy, error, empty) and the tokens it uses.
   - The figure in the interface: sizes, stroke weights relative to figure height, how it sits on a card,
     in the editor, on the sheet. The handles for posing by hand.
   - Motion: what moves, how long, which easing, and why. Few things.
   - The printed sheet: page, margins, cell, type sizes in mm and pt, black-and-white rule.
   - Per screen: a short spec for each of the nine screens, phone and laptop, that names the components and
     points to the mockup file. Where a mockup image differs from the written spec, the written spec wins:
     say so, and list the known differences per image.
   - Words: the voice of the interface text with ten real examples (button labels, an empty state, an error).
   - A plain list of what you did not check.

3. **`docs/design/tokens.css`: the tokens as CSS custom properties**, one source of truth for colour, type,
   space, radius, border, motion. The README refers to tokens by name. No token unused, no value in the
   README that is not a token.

## How to work
- Decide the system before you generate the screens. Generate the key visual and the figure sheet early;
  they set the tone.
- Run commands in the foreground. No `rm`, no `sudo`, no `bash -c`, no heredocs; write files with your
  file tool and run one plain command.
- Finish everything. If image generation fails, say exactly what failed and how often you retried; do not
  replace generated images with hand-written SVG and call it done.

## Final message
End with: the idea in one sentence; the list of files you wrote with their sizes in KB; per image how many
tries it took and what is still wrong with it; what you verified and how (command and result); what you
could not check.
