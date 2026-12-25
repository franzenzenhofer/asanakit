# E8 - Studio concept

Status: delivered on 2026-12-25. Written by Opus, reviewed by the lead. This epic has no tickets left; its
output is the input of E9 and a requirements list for E2 to E7.

Deliverables:
- `docs/concept/studio.md`: who the app is for, the object model, the remix rules, sharing, storage, the
  screens, what the app needs from the engine (R1 to R30), what is not in version 1, the technology.
- `docs/concept/studio-wireframe.html`: one self-contained page with 9 screens as a clickable wireframe,
  drawn with real figures from the engine.
- The 44 tickets of the rebuild: `E9-studio-rebuild.md`.
- The visual design, made after the concept by Codex gpt-6.3-astra with image generation:
  `docs/design/README.md`, `docs/design/tokens.css`, `docs/design/mockups/`.

## The concept in ten decisions
1. The first change to a library object or a received object makes an independent copy ("Make my own").
2. A sheet pins each asana by content hash. An update arrives only after the teacher says yes.
3. An id never changes on rename. A variation extends one base, one level deep. `derivedFrom` carries the
   whole origin trail in the file.
4. The word and the format "sequence" go away. A sequence is a sheet.
5. A change inside a sheet applies only there by default. Merging means inserting sections from another
   sheet.
6. When both sides changed, import keeps both. No import choice can lose work.
7. Sharing: a link that carries the whole sheet in its fragment (budget 8,000 characters) and files first,
   with no server. Stored short links second, account-free device sync third.
8. The asana editor has three layers: choose a ready variation or borrow a body part; pull dots; precise
   sliders.
9. Work lives in IndexedDB with autosave, earlier versions and one readable backup file.
10. Preact, signals and Vite stay. Navigation has two places: Library and My work.
12. Owner's order of 2026-12-25: no legacy, no legacy fallbacks. One format version; nothing old is read,
    converted or taken over (E3-04, E3-18, the rules of E9).
11. Owner's decision of 2026-12-25: the figure is the traditional asana stick figure, slightly hand-drawn,
    by default everywhere. Other figure styles are options in Settings (concept 6.10, E5-22, E9-45).

## Where the lead decided differently from the concept
- `extends.hash` may be left out inside the bundled library (E3-12). Reason: the library is published as one
  unit; pinning would force re-pinning about 25 files on every fix of a base pose.
- The bone direction block is named `aim` in v3, not `world` (E3-08). Reason: in v3 the directions turn with
  the figure, so "world" would be wrong for 40 years.
- PDF writing is its own package `packages/pdf` (E7-10), not part of the engine. Reason: the engine keeps
  its short dependency list.
- The concept budget "under 8 ms per drag on a mid-range phone" is tested in the engine as "under 2 ms in
  Node" (E5-19); the phone number is checked in E9-17.

## What the app needs from the engine, and where it is built
Requirement numbers are those of section 7 of the concept.

- R1 `parseDocument`: E3-04.
- R2 `serializeDocument`: E2-12.
- R3 `migrate`: dropped. Owner's order of 2026-12-25: no legacy. One format version, no migration; a file
  in another version is refused by R1.
- R4 `readBundle`, `writeBundle`: E3-20.
- R5 `hashDocument`: E3-11.
- R6 `applyVariation`: E3-12.
- R7 `extractVariation`: E3-19.
- R8 `diffPoses`: E3-19.
- R9 `solvePose`, synchronous: E2-02.
- R10 lint issues with data: E4-15.
- R11 `renderPoseSvg` public: E2-14.
- R12 drawing independent of size (broken today): E0-05.
- R13 `projectLandmarks` and back: E5-18.
- R14 `dragLandmark`: E5-19.
- R15 `adjustJoint`: E2-11.
- R16 `borrowRegion`: E5-20.
- R17 `reachContact`, `limitJoint`: E5-21.
- R18 plain words for joints: E4-15.
- R19 props bolster, chair, blanket: E5-13.
- R20 sheet layout with notes, cues, repeat, seconds, start side, camera per step, fit to pages: E3-14,
  E7-02, E7-04, E7-07.
- R21 `sheetToPdf`: E7-10.
- R22 one bundled font: E4-13.
- R23 `insertSections`: E7-08.
- R24 `swapPose`: E7-08.
- R25 `diffSheets`: E7-08.
- R26 `packSheet`: E7-09.
- R27 `setPins`, `outdatedPins`: E7-09.
- R28 library in the browser, old versions by hash: E2-06, E6-18.
- R29 `normalizeForSearch`: E6-19.
- R30 3D viewer component: E2-08.

## Not checked
- Whether common messengers pass links of 8,000 characters. E9-31 tests it on real devices; the budget is
  one constant.
- The comparison with other sequence builders rests on their public pages, read on 2026-12-25. No product
  was used hands-on. Sources are listed at the end of the concept.
- No yoga teacher has seen the concept or the wireframe.
