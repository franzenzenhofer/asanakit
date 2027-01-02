# E12 - Start, look and settings

Status: open. The owner's order of 2027-01-01: a start screen, the logo always there, settings at the right, much more white space, and lettering that feels yogic without becoming cringe.
The decisions are in `docs/design/look.md`; it wins over `docs/design/README.md` where they differ.

### E12-01 A clickable prototype and a map of the flow
- Goal: the owner can walk the new flow on a phone before it is built, and sees all journeys on one page.
- Steps: three directions as mockups by Codex image generation (done 2027-01-01: B, the old practice manual, with the ground line of A and a green accent); then one page with real figures, and a map of five journeys with taps before and after.
- Proof: scripted walks at 390x844, 320x640 and 1280x800. The map is `docs/design/flow.md`, what it decided is in `docs/design/look.md`. The prototype itself is thrown away.
- Depends on: nothing. Size: L (split: mockups, prototype, map).

### E12-02 Type, colour and space
- Goal: the tokens and building blocks of the new look.
- Files: `docs/design/tokens.css`, `docs/design/README.md`, `apps/studio/src/styles/`, `src/ui/`, `src/kit/`, `packages/engine/fonts` only if a picture needs the serif.
- Steps: book serif for names with full diacritics and a true italic; Source Sans 3 for controls; white ground; green only for the one filled button, ticks and the current tab, because red and blue already speak of muscles; the ground line across the screen as the only separator.
- Proof: the kit page in pictures at three widths, looked at; contrast measured; no text below 16 px.
- Depends on: E12-01. Size: M.

### E12-03 The mark and the wordmark
- Goal: the asanakit logo with its wordmark stands at the top of every screen, also in the editor, the list "Save to" and every list to choose from, and leads Home.
- Files: `apps/studio/src/ui/brand-mark.tsx`, `ui/shell.tsx`, `apps/studio/public` icons.
- Steps: the mark is drawn with the pen of the engine, as vector, and can be read at 24 px and as an app icon.
- Proof: a test finds it on every screen; the icon looked at in all sizes.
- Depends on: E12-02. Size: M.

### E12-04 The header with the settings icon
- Goal: a settings icon at the top right of every screen; Back from Settings leads to the same place.
- Files: `apps/studio/src/ui/shell.tsx`, `ui/navigation.tsx`, `router.ts`.
- Steps: two tabs, Home and Asanas; on a phone no tab bar inside an asana, a sheet or the editor.
- Proof: browser test from each screen to Settings and back to the same scroll position.
- Depends on: E12-03. Size: M.

### E12-05 The start screen
- Goal: a new teacher opens a series or starts a sheet with one tap; who comes back finds their own sheets first.
- Files: `apps/studio/src/screens/home/` (new); `screens/my-work/` and the Library as opening screen go.
- Steps: first visit: New sheet and the series. Later: Continue (the three opened last), drafts, All sheets, series. Series come from the data, none is named in the code.
- Proof: browser tests for first visit, later visit and 37 own sheets; pictures looked at.
- Depends on: E12-04, E11-02. Size: L (split: first visit, later visit).

### E12-06 A sheet to scroll through
- Goal: large figures on one floor, much white space; a tap opens the asana exactly as the sheet shows it, Back returns to the same step.
- Files: `apps/studio/src/screens/sheet/`.
- Proof: pictures at three widths; browser test for the way there and back.
- Depends on: E12-02. Size: M.

### E12-07 The page of an asana
- Goal: one very large figure, its names, what to do, Save and Edit. Below the figure only Muscles, Back view and 3D.
- Files: `apps/studio/src/screens/asana/`.
- Steps: the three rows of switches go; Share, Export and Print into a menu. Front and back stay reachable with one tap.
- Steps, left over from E12-06: a tap in a sheet opens the asana exactly as the sheet shows it, so with its side, camera, style and the drawing that the
  sheet means, also when only the sheet carries it. That needs an address with sheet, section and step.
  The address is there, `#/sheet/<id>/asana/2-1`, and so is `openStep` in `engine/sheet-step.ts`, which opens the asana of a step; no page uses them yet.
  Save reads the three from the route of the page too: so "Your copy of <series>" is offered also after a reload or from a link, and exactly that
  step is ticked.
- Proof: the figure takes the largest undivided area at 390x844 (measured); pictures looked at.
- Depends on: E12-06, E11-06. Size: M.

### E12-08 The tab Asanas
- Goal: find any of about 300 asanas in English or Sanskrit, by family, and your own variations.
- Why: 154 asanas are 28 phone screens today, and the library doubles.
- Files: `apps/studio/src/screens/library/`.
- Proof: search and families by browser test; opening and scrolling stay quick with 300 asanas on a phone (measured).
- Depends on: E12-04. Size: M.

### E12-09 Everything about the drawing in Settings
- Goal: how figures are drawn is chosen in one place, with one live figure that shows every choice at once.
- Files: `apps/studio/src/screens/settings/`, `src/engine/settings.ts`, `packages/engine/src/render/styles.ts`.
- Steps: figure style, line strength, left side grey or black, lettering, muscles shown by default, names (English, Sanskrit, both), paper, start side with a small sheet. One rule: Settings counts for every screen; a sheet can keep its own style for print.
- Why: today three rules for the style stand side by side, and a tap on an asana page changes the whole device.
- Steps, done: `engine/settings.ts` has the options for lines, left side and names, with their choices and first values. Nothing stores or shows them yet.
- Steps, left: the record of the settings gets them, each one required; then `remix/new-sheet.ts` and `remix/general.ts`, which take all but the side for the print of
  a sheet, must name what they take, and `remix/settings-import.ts` must compare all of them. Show them and use them on every screen. Lines and left side need E13-20.
- Proof: each choice changes the live figure, every screen and a new print; stored and restored.
- Depends on: E12-02, E13-20. Size: M.

### E12-10 The editor in the new look
- Goal: move, choose, name, save: simpler to see and to use with a thumb.
- Files: `apps/studio/src/screens/editor/`.
- Proof: an own walk on a phone-sized screen with touch; pictures looked at; the scenario of E11-08.
- Depends on: E11-08, E12-07. Size: M.

### E12-11 Print and share in the new look
- Goal: a printed sheet shows the same calm page, with the chosen drawing options.
- Files: `apps/studio/src/screens/print/`, `packages/engine/src/render/`, `packages/pdf`.
- Proof: PDF of three sheets looked at, page by page.
- Depends on: E12-09. Size: M.

### E12-12 Five walks, then live
- Goal: the new flow goes live in one piece.
- Steps: the five users of the walk of 2027-01-01 again, with taps before and after; Astra looks at every screen; accessibility with keyboard and screen reader names; deploy; the same walks on the live site.
- Proof: no journey takes more taps than before; a new user saves a changed asana into a new sheet without help.
- Depends on: all of E11 and E12. Size: L (split: walks, repairs, switch).

### E12-13 The picked look goes in through the building blocks
- Goal: the picked direction, "Ink circle", becomes the look of the Studio, changed in the tokens and in `src/ui`, not screen by screen. Buttons get soft, there is
  far less text, and only the start screen may have a painting: every asana keeps the drawing of the engine.
- Where the look is decided:
  - Values: `docs/design/tokens.css`. A card has `--card`, `--card-edge`, `--card-shadow` and `--radius`; the buttons share the last. Room inside a card has no token yet.
  - Card (`ui/card.tsx`, `styles/card.css`): a step of a sheet, Continue and the series on Home. The index (`ui/index-card.tsx`), the rows of a list (`ui/object-row.tsx`)
    and the pictures to choose from (`ui/picture-button.tsx`) have the same class.
  - Parts of a page (`styles/page.css`): `ui/page-head.tsx`, `ui/section.tsx`, `ui/command-bar.tsx`. Whose something is: `ui/owner-mark.tsx`.
  - Buttons: `ui/button.tsx` (now with an icon), `ui/icon-button.tsx`, `styles/button.css`. Icons: `ui/icon.tsx`.
  - Fields: `styles/field.css`. Choices, tabs and strips: `styles/choice.css`. Top bar and tab bar: `styles/frame.css`. Messages and dialogs: `styles/container.css`.
  - The ground line: `ui/ground.tsx`, placed by the lists that it runs through (`home.css`, `sheet.css`, `asana.css`).
- Still to be made of the building blocks, in the screens of Save, once the branches are joined:
  - `screens/asana`: the head (`.asana-head`) from PageHead, `.asana-fact` from OwnerMark, `.asana-commands` from CommandBar, the title of the variations from Section.
  - `screens/builder`: `.sheet-head` from PageHead, `.sheet-fact` from OwnerMark, `.builder-bar` from CommandBar, `.builder-section` from Section, and the buttons
    written by hand (`.section-button`, `.pick`, `.object-name`).
  - `screens/editor`: the head (`.editor-head`) from PageHead, and `hold-button.tsx`, which repeats the classes of a button.
  - `screens/save`: the button with its tick takes the icon as `icon`.
- Also by themselves today: the titles in `screens/origin`, `screens/share` and `screens/print` (`font: var(--section)`), the boxes of `settings.css`, `receive.css`
  and `install.css`, and the link `.page-link`, which is only a class.
- Steps: first the rules in `docs/design/look.md` and `docs/design/README.md` that forbid cards, shadows and round buttons are written anew; then the tokens; then each
  building block on the page of `npm run studio:dev` with `/kit/`; then the screens, looked at one by one. `--elevation`, which nothing uses, goes.
- Proof: pictures of every screen at 320, 390 and 1280, looked at; accessibility tests; no screen says a colour, an edge or a corner by itself.
- Depends on: the design document of the picked direction, "Ink circle", once the owner has agreed to it; E11-08, E12-06. Size: M.
