# asanakit Studio: the concept

Status: decided concept, 2026-12-25. Input for epic E9 (Studio rebuild) and a requirements list for the engine epics E3 to E7.
The clickable wireframe is next to this file: `studio-wireframe.html`.

**In one sentence:** Studio is where a yoga teacher opens an asana or a whole sheet, changes it until it fits the people in the room, prints it, and hands it to a colleague who can change it again.

How to read this document: everything is decided. "Rejected" lines name the alternative and the reason. "Assumption" marks something that was not checked with real teachers or devices. Sizes in KB are uncompressed (1 KB = 1,000 bytes) unless stated.

## 1. Who it is for, and the jobs

### The person
A yoga teacher who knows bodies and does not know joint angles. They plan on a laptop or on the sofa with a phone, and teach with the phone lying next to the mat. They print. They swap material with colleagues in messengers, not in platforms.

### The jobs
| Job | What "done" looks like |
|---|---|
| Prepare a class | One sheet with the order, sides and breaths, readable from the floor |
| Workshop handout | Paper, one or two pages, with the teacher's own words under the figures |
| Teacher training material | The same asana as three variations and from three angles, consistently drawn |
| Mysore-style cheat sheet | A full series on one or two pages, small figures, numbers, vinyasa order |
| Home practice for one student | A short sheet with that student's variations, sent to a phone |

### Three scenarios
**A. Tuesday beginners.** Two people in the class have sore wrists and one has a stiff hip. The teacher opens the "Hatha Beginner Flow", taps "Edit", swaps downward dog for child's pose, and in Triangle picks the ready-made variation "hand on block", for this sheet only. They print one A4 page. The original flow and all other sheets are untouched.

**B. The colleague's sheet.** A teacher sends a sheet as a link in a messenger. The colleague opens it on a phone, sees the figures at once, without an account or an install. They tap "Edit" to change it, or take the "Hips" section into their own Thursday sheet, and lower the breath counts. Their sheet says "Hips: from Tuesday beginners".

**C. The training handout.** A teacher trainer wants Warrior II in three stances. They open Warrior II, make a variation, pull the front foot closer with a finger, name it "short stance", and repeat it for a long stance. All three go on one sheet, seen from the front and from above, as a vector PDF.

### What exists today, and what we learn from it
What the products say about themselves (sources at the end; features marked "not described" may still exist):

| Product | Good at | Weak for remixing and sharing |
|---|---|---|
| Tummee | Duplicate and merge sequences, multi-select poses, labels, large feature set | Subscription. A missing pose is something you request and they draw for you |
| Sequence Wiz | Closest to us: customizable stick figures, a pose editor, versions of a pose, rows saved as favorites, templates to copy | The page does not describe how a colleague receives a sequence and changes it, or where a copy came from |
| Pocket Yoga Teacher | Fast building by tapping, suggestions for what follows, sending a practice by email, message or AirDrop | No own poses described on its page |
| FLOW | Print-ready PDF, works offline, student links | Fixed library of illustrated poses, custom poses not described, 3 saved sequences in the free tier |
| Yogidia | Reviews describe copying and editing a shared plan, uploading own pose images, PDF | An uploaded picture cannot be bent, turned or mirrored. The home page confirms none of these features, so treat this row as second-hand |
| Ashtanga and Jivamukti sheets (PDF or web page) | The format teachers love: a whole practice on a few pages, sides and breath counts | A finished document. Nothing on the pages offers a way to change it |

Lessons taken over: duplicate and merge are expected basics, "versions of a pose" is how teachers think, the printout is the product, and the first result must come without a login.

### What this app does that a picture library cannot
- **A variation is a real new picture.** The engine draws the body from data. Bend the knee less and you get a correct new drawing, not the nearest stock image.
- **Any angle.** The same asana from the front, the side, above, or in 3D.
- **The file is yours.** Readable text that opens without us.
- **Origin is part of the file.** A remix says what it was made from.

Competitors with a pose editor can also produce new pictures, so the honest edge is the combination: 3D truth, open files, origin trail, no account.

## 2. Object model

### In the teacher's words
| Word in the app | Meaning |
|---|---|
| **Asana** | One posture with name, cues, breath, gaze and a drawing |
| **Variation** | An asana made from another asana. It remembers which one and stores only what is different |
| **Sheet** | A practice on paper: sections, and in them steps. A step is an asana plus side, breaths, note |
| **Collection** | A named list of sheets and asanas, for example "Teacher training 2027" |
| **Library** | The asanas and sheets that come with the app. Nobody can change them, everybody can make their own from them |
| **My work** | Everything the teacher made or kept |

The word "sequence" disappears from the app and from the format. A sequence is a sheet nobody has laid out yet. The bundled `.seq.yaml` files become `.sheet.yaml` files. Rejected: keeping both, because one idea needs one format.

### In data
One object is one readable YAML document. Every document starts with `asanakit: 4` and `kind: pose | sheet | collection`, so its type survives a lost file extension.

A variation, as stored:

```yaml
asanakit: 4
kind: pose
id: virabhadrasana-b-short-stance-p3x9d
name: Warrior II, short stance
extends: { id: virabhadrasana-b, hash: "sha256:..." }
difficulty: 2
figure:
  aim:
    thighL: { azimuth: 90, elevation: -42 }
    thighR: { azimuth: -90, elevation: -59 }
    shinR: { azimuth: -90, elevation: -59 }
updated: 2026-12-25
```

A sheet, as stored:

```yaml
asanakit: 4
kind: sheet
id: tuesday-beginners-k7q2m
name: Tuesday beginners
derivedFrom:
  - { id: hatha-beginner, name: Hatha Beginner Flow, hash: "sha256:..." }
print: { paper: a4, orientation: portrait, columns: 4, style: stick }
sections:
  - name: Standing
    repeat: 2
    steps:
      - { pose: virabhadrasana-b, breath: exhale, count: 5, side: both }
      - { pose: utthita-trikonasana-block-m4t8w, count: 5, side: both, note: Block on the high side }
  - name: Hips
    derivedFrom: [{ id: thursday-slow-w2c6r, name: Thursday slow, hash: "sha256:..." }]
    steps:
      - { pose: baddha-konasana, seconds: 90 }
poses:
  - { id: virabhadrasana-b, hash: "sha256:..." }
  - { id: baddha-konasana, hash: "sha256:..." }
  - id: utthita-trikonasana-block-m4t8w
    name: Triangle, hand on block
    extends: { id: utthita-trikonasana, hash: "sha256:..." }
    figure: { }          # the differences
```

### Rules for the format (requirements for E3)
1. **`extends` is always one level deep.** A variation of a variation extends the same base and copies the overrides. Reading a file then needs at most one other document. Rejected: chains, because one missing link kills the drawing. Lead decision (roadmap E3-12): inside the bundled library the `hash` of `extends` may be left out, because the library is published as one unit; everything the app writes carries it.
2. **Override rule.** Bones merge one by one. A bone given in `aim` replaces the base's `joints` value for that bone, and the other way round. Lists (cues, props, contact, tags) are replaced whole. `null` removes a value.
3. **`derivedFrom` is a list, nearest parent first.** Each entry has `id`, `name`, `hash`, optional `by`. The full trail travels in the file, so it is readable even when no parent can be found. When the only parent is the `extends` base, `derivedFrom` is left out.
4. **`poses` in a sheet names every pose the sheet uses**, in one of two forms: a pin (`id` + `hash`) for a library asana, or an embedded copy for everything else. An asana from My work is embedded under its own `id`, which is how the app finds "used in 4 sheets". A variation made only for this sheet has an `id` that does not exist in My work.
5. **New step and section fields:** `seconds` (instead of `count`), `camera` (this step seen from another side), section `repeat`, sheet `startSide: left | right` for `side: both`.
6. **`updated` (date) and `by` (free text) are optional.** They do not count for the hash, and neither does `derivedFrom`: the hash is about content, not history. `by` is empty until the teacher types a name.

### Identity
- **`id` says which object it is, forever.** It is made once from the first name plus five random characters (`tuesday-beginners-k7q2m`). Renaming never changes it. Library ids have no suffix. Today the id follows the name, so renaming one pose to the name of another silently overwrites it. That must be impossible.
- **`hash` says which exact content it is.** SHA-256 over a canonical form of the meaning, not the text: comments, key order and spacing do not matter. A variation is resolved first, so a variation and its written-out form have the same hash. Embedded and pinned poses count the same, so a sheet has one hash however it is packed.
- Same `id`, same `hash`: the same thing. Same `id`, other `hash`: another version of the same thing. Other `id`: another thing.

### What "my copy" means
- Library objects and received objects are read-only. A changed asana is a draft until Save makes a variation of it, with a new `id` (see `save.md`). The first change of a sheet makes a copy with a new `id` and a `derivedFrom` line. Opening alone makes none, and the builder says so in one line until then: "Your first change makes your own copy. The original stays." An undo back to the start leaves the copy there, without differences.
- My copy is complete and independent. Nothing outside can change it, and it works if the original disappears. A variation stores only what is different, so the app keeps the original with it (section 5).
- Objects made here are edited in place. They are not copied on every change.

### Files
| File | Content |
|---|---|
| `name.pose.yaml` | One asana. A downloaded variation is written out in full (all bones) with `derivedFrom`, so it opens alone |
| `name.sheet.yaml` | One sheet with every pose embedded in full. Nothing else is needed to draw it |
| `name.asanakit.yaml` | Several documents in one file, separated by `---`: a shared collection, or the whole backup. A backup starts with one extra document, `kind: backup`, with the date and a list of all objects with their hash and earlier hashes. The old version of an asana that a variation was made from comes along at the end |

Rejected: a ZIP. A plain multi-document YAML file can be read in any text editor in 2060 and needs no archive library.

## 3. Remix: the rules

One principle covers all cases: **nothing changes behind your back.** A sheet pins the exact version of each asana. Every update is something the teacher sees and accepts.

### The operations
| The teacher wants to | What happens |
|---|---|
| **Edit an asana** | The editor opens at once. What is changed is a draft, also after leaving: the page then says "Continue editing". Save opens the list of sheets. For one of the Library, or a received one, it makes a new variation with `extends`. The original stays |
| **Edit a sheet or a collection** | The same: the first change makes a new one with a new `id`, `derivedFrom` points to the original, all of it copied |
| **Change an asana in a sheet** | Tap a step, "Edit this asana". Save has exactly this step ticked. Other steps and sheets stay as they are until they are ticked too |
| **Use that change elsewhere** | "Save to my asanas" on the embedded variation |
| **Change it everywhere** | See the next section |
| **Swap an asana** | Pick another one. Side, breaths and note stay, a custom label goes. Suggestions first: its variations, then the same family, then search |
| **Take a section from another sheet** | "Insert from a sheet": pick the sheet, tick sections or single steps, choose the place. The section keeps a `derivedFrom` line |
| **Merge two sheets** | The same screen with all sections ticked. The result is sheet A followed by the sections of B. Title and print settings of A win |
| **Adopt a colleague's sheet** | "Keep" stores it unchanged. "Edit" opens it, and the first change makes the copy |

Rejected: a separate "merge" feature with line-by-line reconciliation. Sheets are ordered lists for humans. Inserting sections and dragging them is what a teacher means by "merge".

### This step, this sheet, or everywhere
- **The same asana several times in one sheet:** a change applies to the tapped step. A line below says "Also at steps 8 and 14" with a tick box, off by default.
- **An asana of mine:** the list "Save to" shows which sheets have it as it was before, and a tick puts the new one in its place. No sheet changes without a tick, because a printed handout and its sheet should agree.
- **A library asana, everywhere:** the library cannot change. Save makes a variation, and the list shows the sheets that have the original. A tick puts the variation in its place.
- "Update all" is one action with one undo.

### Where something came from
Every copy has a mark under its title, "Your copy of Hatha Beginner Flow", and beside it "View original". Tapping that opens the origin view: the trail as a list, nearest first, and for an asana the before and after pictures with the differences in words ("Front knee: 80 degrees bend, now 48").

A parent that is on the device can be opened. One that is not is shown by name and stays readable text.

### Updates from the original
- **From the library.** When a new app version ships a better drawing, sheets keep the old one. They show "3 asanas have a newer drawing. Review". Review shows old and new side by side, each with Use new or Keep.
- **For variations** the same review re-applies the overrides to the new base, shows the result, and asks. A failed body check is shown on the spot.
- **From a colleague.** There is no live connection. If they send a newer version and I kept the original unchanged, it is replaced in one tap. If I made my own copy, the copy is not touched, and the new version is stored next to it with "Compare with mine".
- **Step 2 of delivery** adds "take over single changes" in that comparison. Version 1 shows the differences and offers Insert from a sheet.

Old library drawings stay available: `packages/library` keeps every published pose version in an append-only folder named by hash, and the app hosts them as static files. If a pinned version cannot be fetched, because the device is offline, the app says which asana is missing. It never draws the current one in its place.

Tapping a figure opens the asana as the Library has it now. When the sheet shows another drawing of it, that page says so in its first line: "The sheet has another drawing of this asana and keeps it. This is the one the Library has now."

### Import: what happens when I already have it
The app keeps a private list of the hashes of all earlier versions of each object (section 5 says what a version is). That decides most cases without a question.

| Incoming object | Action |
|---|---|
| Unknown `id` | Add it |
| Same `id`, same `hash` | Nothing. "You already have this" |
| Same `id`, incoming hash is one of my earlier versions | Nothing. "You have a newer version" |
| Same `id`, and I never changed mine since I received it | "Newer version received": **Replace** (default) or Keep both |
| A backup in which my current hash is an earlier version | Replace, no question. The history in a backup counts only for the document whose hash its list has. For any other one both have changed |
| Same `id`, both changed | **Keep both** (default), Keep mine, Take theirs. Shown side by side with the list of differences |
| Damaged or not an asanakit file | Refused, with the reason in plain words. Nothing is changed |
| In another version of the format | Refused as a whole, never a partial import. It says whether a newer or an earlier Studio made it |

"Keep both" gives the incoming one a new `id`, a `derivedFrom` line and the suffix "(received)". Several conflicts are decided in one list, with "Do the same for all". "Take theirs" keeps my version under Earlier versions, so no button in this table can lose work.

## 4. Sharing with others

### What was measured
Raw-deflate plus base64url, on the repo's real yoga data in a simulated v3 form with full SHA-256 pins. "5 variations" also adds a note to every step.

| Sheet | Steps | Different asanas | Sheet with pins | Link | Link with 5 variations and notes | Everything embedded (v2 data) |
|---|---|---|---|---|---|---|
| Sun Salutation A | 11 | 7 | 1.8 KB | 878 characters | 1,554 | 13.2 KB |
| Hatha Beginner | 18 | 18 | 3.6 KB | 1,683 | 2,742 | 36.7 KB |
| Ashtanga Primary | 50 | 37 | 8.2 KB | 3,131 | 4,767 | 76.6 KB (link 12,218) |
| Stress test: all 108 asanas, 10 variations, notes | 108 | 108 | 30.8 KB | - | 11,060 | - |

One variation alone is about 300 characters. All 108 library poses together are 160.8 KB (24.1 KB deflated).

### Decision: file and fragment link first, stored short link second, own sync third
**Step 1 (version 1): no server at all.**
- **Link:** `https://asanakit.franzai.com/#/i/1.<data>`. The data is the whole sheet: steps, notes, own variations, and pins for library asanas. It sits behind the `#`, so browsers do not send it to the server.
- **Budget: 8,000 characters** for the complete link. All bundled sheets fit, also with variations and notes. Desktop browsers accept far more (Chromium 2 MB, Firefox 1 MB by default), but messengers are the weak spot. Assumption: 8,000 characters survive the common messengers. Ticket E9-31 tests this on real devices, and the number is one constant.
- **File:** for bigger sheets, and always offered next to the link. It embeds everything, an older drawing exactly as the pages show it.
- `1.` is the codec version. The old link forms `#/p/` and `#/s/` are not supported (no legacy).

**Step 2: a stored short link.** `https://asanakit.franzai.com/s/<hash>`, for three things a fragment link cannot do: sheets over the budget, a small QR code on the printed handout, and a preview with title and picture in the messenger.
- One Worker and one R2 bucket. `POST` takes a sheet up to 250 KB, checks it with the same engine code, stores it under its hash. `GET` returns it. Stored content never changes.
- Only valid asanakit documents are accepted, so it cannot become a file host for strangers. Uploads are rate-limited per address.
- No account. The sender's device keeps a delete key, so "Stop sharing" works.
- Before the first upload the app says: "Anyone with the link can read this sheet, including your notes."
- Cost is no argument against it: R2 includes 10 GB per month for free, about 130,000 sheets of 76.6 KB.
- The app never depends on it. If the service ends, files and fragment links still open.

**Step 3: my own devices.** See section 5. It is a sync for one person, not a platform.

### What the recipient sees on a phone
1. The link opens the sheet view immediately. No login, no install prompt, no dialog.
2. Large figures in order, sides, breaths, notes. "Shared with you" at the top.
3. Three buttons: **Edit**, **Keep**, **Print**.
4. Nothing of theirs is touched. Today a received link replaces the sheet that is open. That is a data-loss bug, and the new receive screen removes it.
5. Tapping a figure opens the asana, turnable in 3D.

### Ruled out
| Ruled out | Why |
|---|---|
| Accounts with email and password | They add personal data, resets and support, and none of the jobs needs them |
| Public gallery, likes, comments | It needs moderation and copyright handling. Teachers already have channels to pass a link |
| Live editing by two people | It needs conflict-free data types and a permanent server. Teachers hand over, they do not co-write |
| Google Drive or Dropbox connection | It ties the app to a foreign API and its login. A backup file can be put there by hand |
| Always embedding everything in the link | Ashtanga Primary would be 12,218 characters instead of 3,131 |

## 5. Storage and longevity

### Where the data lives
- **IndexedDB**, database `asanakit-studio`. The store `objects` holds everything the teacher made or kept, under kind and id; whether it was made here or received is a field of the record. The store `versions` holds the earlier versions, and the store `deleted` what is in Recently deleted. The store `backups` holds the day of the last backup and the hashes in it, not the backup itself. Settings get a store of their own with their ticket.
- **Drafts** are in the store `drafts`, one for each asana or step that was opened: what was changed and not saved (`save.md`, section 5). The store `recent` knows when a sheet was last opened on this device; no backup has it.
- A record holds the **YAML text** plus derived fields (id, kind, name, hash, earlier hashes, dates, made here or received). The text is the truth and the rest can be rebuilt.
- The record of a **variation** also holds the text of the asana it was made from, in exactly that version. This is not derived: the original can change or go, and the variation must still be drawn. The record of a **sheet** holds the same for every variation in the sheet.
- Rejected: `localStorage` (the app before used it), because it is small, synchronous and all-or-nothing. Rejected: the browser's private file system, because it adds a second model without a benefit for documents of a few KB.

### Never losing work
1. **Nothing is lost without a Save.** Every change is stored within half a second after the hands rest, and at once when the page is hidden: of a sheet in the sheet, of an asana in its draft. Only Save puts a changed asana into sheets. When storing fails, the work stays on the screen with Retry. When another tab changed or deleted the same sheet meanwhile, the work goes on in a copy, "Tree (copy)", and the app says so. When it changed the same draft, the page says so and offers "Keep this one".
2. **Undo and redo** in every editor, one step per gesture.
3. **Earlier versions:** the last 20 per object, with restore. Of an asana, a version is what was there before a Save. Of a sheet, it is what was there before the builder was opened, when it was left or shared, and one state for every ten minutes of work without a pause. The half-second states in between are none.
4. **Deleting** moves to "Recently deleted" for 30 days, with all earlier versions. Restoring gives back everything. When the same object came back another way meanwhile, the app asks, and the two change places. Only when the device has no room to keep it, the app offers to delete it for good.
5. **Backup file:** one tap in My work gives `asanakit-backup-2026-12-25.asanakit.yaml` with all objects and their earlier hashes. My work always shows the age of the last backup. After 10 changed objects or 30 days it becomes a visible reminder. What is in Recently deleted is not in the file. Importing the file brings everything in it back. Drafts are in it too, in the key `x-drafts` of its header, and Import takes those of which this device has none.
6. **Persistent storage** is requested after the first own object, and once in each later visit that adds one, until the browser grants it.

### The iPhone rule
Safari deletes script-written storage, IndexedDB included, after 7 days of Safari use without a tap or a key on the site. Web apps on the home screen are exempt, but their data is separate from Safari's.

Decision: on iOS, in a Safari tab, one screen is shown after the first own object: "Add Studio to your home screen, so your work stays". It has the two steps as pictures and "Not now". It never comes while somebody edits, at the earliest after Done, on a page to look at. Work made in the tab does not move along by itself, so the screen says how the backup file brings it there. My work keeps a warning line until a backup is made.

### Phone to laptop
- Version 1: the backup file through the phone's share dialog, opened on the laptop. The import rules in section 3 make repeating this safe in both directions.
- Step 3, only if wanted: **device sync without an account.** The first device makes a random key and shows it as a QR code. The second device scans it. Everything is encrypted on the device and stored as one blob per object in R2, addressed by the key. The import rules resolve conflicts. A lost key costs only the sync, since each device still has everything.
- When to build it: when 20 teachers have asked for it unprompted, or 100 stored short links are created per month. Both can be counted without tracking anybody.

### Offline
The app, all library asanas and all own work are available offline after the first visit. Only creating a short link and fetching an old library drawing need a connection. An app update is announced with "New version ready. Reload" and never happens in the middle of an edit.

### When the format changes
- Owner's order of 2026-12-25: no legacy, no legacy fallbacks. The app reads exactly one format version. A file or link in any other version is refused as a whole with a clear message. It is never converted, and fields are never dropped.
- Hashes in `derivedFrom` are never rewritten. They name the version as it was received.

## 6. Screens and flow

```
Asanas -----> Asana view ----> Asana editor
                  |                 |
                  v                 v
Home -------> Sheet view <----> Sheet builder ----> Print and export
   |             ^                  |
   +--> My work -+                  +--> Swap / Insert from a sheet
   |
   +--> Import                      Origin (from any copy)
```

Navigation: two places, **Home** and **Asanas**, at the bottom of a phone on these two screens alone, and in the top bar on a laptop. The logo on every screen leads Home, and the icon at the top right to the settings. Home begins with what the teacher worked on last and has the series; My work, the list of everything, is one tap further. Asanas has the asanas of the Library. Everything else is opened from an object. Rejected: today's "Editor" and "Sheets" tabs, because a tab for a single open document hides which document it is and lets a second one replace it.

Shared rules: text at least 16px, touch targets at least 44px, light background only, no hover effects, one primary button per screen, the browser's back button always works. Laptop layout starts at 900px width.

### 6.1 Library
- **Purpose:** find an asana in seconds. The ready-made sheets stand on Home, as series.
- **On it:** search field, chips for family (Standing, Seated, Twist, ...) and level (1 to 5), grid of figures with English and Sanskrit name. Two columns on a phone, five or six on a laptop. Own asanas that match appear first, marked "Mine".
- **Actions:** open.
- **Empty state:** "Nothing called 'xyz'." with the three closest names and "Clear filters".

### 6.2 Asana view
- **Purpose:** understand one asana.
- **On it:** large figure; angle chips (Front, Back, Left, Right, 3/4, Top); a 2D / 3D switch, where 3D is orbited with a finger; names, breath, gaze, cues; "Variations" as a row of small figures; the origin line if it is a copy.
- **Actions:** **Save**, Edit, Share, Export. One tap on Save puts it into the sheet General, and the button says Saved. Then it opens the list "Save to" with a tick for every sheet, see [save.md](save.md).
- **Empty state:** an unknown id shows "This asana is not on this device" with Import and Library.
- The angle found in 3D carries over to 2D. It is a way to look, so Save does not take it along.

### 6.3 Asana editor
**Purpose:** change a posture without knowing joint angles. Three layers, each complete in itself. The first opens by default, so a hand can be pulled without a tap before it.

**Layer 1, "Move":**
- Dots sit on hands, elbows, shoulders, hips, knees, feet and head. **Pull a hand and the elbow follows. Pull a foot and the knee follows. Pull the hips and the body lowers over its planted feet.** This is inverse kinematics on the two bones above the dot, limited by the engine's joint ranges.
- **Planted parts stay.** Whatever the asana lists as floor contact has a small anchor. Tap the anchor to release it. When a hand or foot is dragged to the floor it snaps and gets an anchor.
- In 2D the dot moves in the plane of the picture and depth is kept. To move a foot forward, switch to Side. The angle chips stay visible for this reason.
- Tapping a dot opens **more / less buttons in plain words** for that joint: "Bend / Straighten", "Out to the side / To the middle", "Turn out / Turn in". One tap is 5 degrees. This is also the way without dragging, for keyboard and unsteady hands.
- "Move both sides together" moves the opposite limb along.
- The dots stay on the figure in every layer. A dot that is taken in another one opens this one.
- Nothing taken yet: "Pull a dot to move the figure, or tap one for small steps." The list of all parts stands above the small steps of the chosen one, so these come next for the keyboard.

**Layer 2, "Choose":**
- *Ready variations* of this asana from the library and from My work, as pictures. One tap applies one.
- *Borrow from another asana:* choose Arms, Legs, Upper body or Head, then an asana by its picture. "Arms from Tree" is how teachers talk. This works because every pose is data per bone. No second kind of preset file is needed.
- *Props:* block, strap, wall, chair, bolster, blanket, placed at the hand, foot or seat that is nearest to where it is useful.
- *Mirror* left and right.

**Layer 3, "Precise":** today's sliders with anatomical terms and degrees, joint or direction, camera angles, muscles, and the YAML text. Collapsed under "Precise", remembered once opened.

**Always visible:** the figure (never covered by more than 45 percent), undo, redo, "Hold to see original", Save.

**Body check:** one quiet line below the panel, where it moves nothing, only when a body cannot do this, in teacher language and with a fix: "The left hand does not reach the floor. [Reach down] [Let it float]". "This knee bends further than a knee can. [Limit it]". It never blocks: a warning may be intended. It never says that a figure should be like its original: what the original says of itself leaves the asana with the change that makes it false, in the same step, and so does the hold on the floor of an arm or a leg that somebody moves away from it.

**Details tab:** name (the name of its original), Sanskrit, cues, breath, gaze, level, note.

**Empty state:** none. The editor always starts from an existing asana. "Start from standing" replaces the blank pose of today.

Rejected: sliders first (today), because azimuth and elevation are engine words. Rejected: a photo as input for the pose, because it is a different product with its own errors. Rejected: free full-body IK, where pulling a hand moves everything, because the result surprises. Two bones plus the hips are predictable.

### 6.4 Sheet view
- **Purpose:** read and teach from a sheet. The first thing any recipient sees.
- **On it:** title, description, origin line, sections, steps with large figure, name, side, breaths, note. The figures stand on a ground from edge to edge, which is the only thing that parts one step from the next: one in a line on a phone, two on a laptop. A sheet with several sections has their names above it, to go to one. The pages are in Print.
- **Actions:** **Edit**, Print, Share, "Keep screen on".
- **Empty state:** "This sheet has no steps yet" with Edit.

### 6.5 Sheet builder
- **Purpose:** compose and remix.
- **On it, phone:** a list. Section headers with name and rounds, step rows with handle, figure, name, and one line of facts ("both sides, 5 breaths").
- **On it, laptop:** three columns: library search left, steps in the middle, the live page on the right.
- **Actions on the sheet:** Add asanas (the picker stays open and counts what was added), New section, Insert from a sheet, Preview.
- **Actions on a step (tap opens it below the row):** side (one, both, left, right), breaths or seconds with minus and plus, breath in or out, note, seen from, **Swap**, **Edit this asana**, Duplicate, Remove.
- **Reorder:** drag by the handle, also across sections. Without dragging: Move up, Move down, Move to section. "Select" allows several steps at once.
- **Empty state:** "Add your first asana", "Start from a ready sheet", "Insert from a sheet".
- A step carries a small mark when its asana is changed only in this sheet.

### 6.6 Origin and compare
- **Purpose:** see where something came from and what is different.
- **On it:** the trail as a list; for asanas two figures side by side and the differences in words; for sheets a list of added, removed, moved and changed steps.
- **Actions:** open the parent, Go back to the original (for an asana this removes all overrides, and can be undone), Review newer drawing.
- **Empty state:** "Made from scratch here."

### 6.7 Share and import
- **Share:** a dialog with a preview, what is included ("12 asanas, 2 of your own, 9 notes"), **Send link**, **Send file**, and "Include notes", on by default. If the link is over the budget, only the file button remains, with one line that says why.
- The phone's own share dialog is used where it exists, otherwise Copy link and Download. `.yaml` is not among the file types MDN lists as usually shareable, so the app asks the browser first and falls back to `name.sheet.yaml.txt`. Import looks at the content, not at the extension.
- **Import:** one entry in My work: choose a file, paste a link or text, or drop a file on the laptop. Then the receive screen shows what is inside and what happens to each object (the table in section 3).
- **Empty state:** import without content explains the three ways in.

### 6.8 Print and export
- **Purpose:** paper that looks like the preview.
- **On it:** the real pages, and next to them (below on a phone): A4 / Letter, portrait / landscape, asanas per row (2 to 8), style, what to print (Sanskrit, breaths, numbers, cues, notes), footer.
- **Fit to:** "One page" and "Two pages" choose the columns automatically. Nobody wants to guess column counts.
- **Actions:** **Print**, PDF (vector), PNG per page, and under "Files" the `.sheet.yaml`. For an asana: SVG, PNG, `.pose.yaml`.
- **Empty state:** "Nothing to print yet" with Add asanas.

### 6.9 My work
- **On it:** Sheets, Asanas, Collections, sorted by last change; search; the age of the last backup; New sheet, Import, Backup; Select, to delete one or several; Recently deleted. What cannot be read is named above the lists.
- **Opens from:** Home, with "All sheets", "Your asanas" or "Your collections". The tab is in the address.
- **Empty state:** each tab says what it is for and where to begin.

### 6.9a Home
- **Purpose:** whoever comes back goes on with one tap, and a new teacher opens a series or starts a sheet with one tap.
- **First visit:** "Start your own" with New sheet, then "Or begin with a series".
- **Later:** "Continue" with the three sheets that were opened last and every draft, then New sheet and the ways to My work, then "Series".
- **Series:** every sheet of the Library, the easiest first by the mean difficulty of its asanas, each with three figures from all over it. None is named in the code.
- **Backup:** its line is here only when one is due. What cannot be read is named above everything.
- **At the end:** Import and Recently deleted.

### 6.10 Settings
Added on 2026-12-25 after the owner's decision on the figure.
- **Purpose:** choose how the figure is drawn. The default is the traditional asana stick figure, slightly hand-drawn: a fine pen line, an open oval head, the left side of the body in grey, a thin wavy ground line. This is the figure teachers know from class notes; it is the default on screen, on sheets and in print.
- **On it:** "Figure style" with one small real preview of the same asana per style: Hand-drawn (default, engine style `stick`), Ruled (`blueprint`), Outline, Solid, Anatomy. Below it: paper size (A4 or Letter) and start side (right or left) as defaults for new sheets.
- **Rule:** the choice is the style of every figure outside a sheet, and a new sheet gets it. A sheet is always drawn in its own style, and one that names none is hand-drawn, so a shared sheet looks and prints the same for everyone.
- **When it cannot be used:** settings that this Studio does not know, or cannot read, are never replaced by others. Every page says it with the way out, figures outside a sheet stay undrawn, and no new sheet is made until somebody has chosen again. The defaults count only where nobody has chosen.
- **Reached from:** My work.
- **Stored:** in the `settings` store on the device, and in the backup file. Import takes them only on a device where nobody has chosen yet.

### The main flows in taps
| Flow | Taps |
|---|---|
| Recipient: link to own copy | open, Edit, the first change |
| An asana of the Library, changed and mine | open, Edit, pull, Save, Save |
| Swap one asana in a sheet of mine | step, Swap, new asana |
| Variation only for this sheet | step, Edit this asana, variation, Save, Save |
| Print a ready sheet | open, Print, Print |

## 7. What the app needs from the engine

The app imports only from package entry points. Every operation below must run in a browser, without Node. Today that fails at the front door: the engine's current main entry re-exports a library loader that uses `node:fs`, which is why today's app reaches into engine source files through a path alias.

Status: **has** = exists and only needs to be public; **partly** = exists but is not enough; **missing** = to be built.

| # | Operation | Exact need | Status | Epic |
|---|---|---|---|---|
| R1 | `parseDocument(text)` | Any kind, in the one format version. Returns kind and document, or a list of problems with path and code. A text in any other version is one problem that names both versions | has | E3 |
| R2 | `serializeDocument(doc)` | Stable key order, readable, same input gives same text | partly: lives in the app, poses only | E3 |
| R3 | (dropped) | No legacy: one format version, no migration. A file in another version is refused by R1 | - | - |
| R4 | `readBundle(text)`, `writeBundle(docs)` | Multi-document YAML including the `kind: backup` header; one bad document is reported without losing the others | missing | E3 |
| R5 | `hashDocument(doc)` | SHA-256 of the canonical form as defined in section 2, same result in browser, Node and Worker. There is one format version, so there is one canonical form | missing | E3 |
| R6 | `applyVariation(base, variation)` | Resolves `extends` with the override rule; clear error if the base hash differs | missing | E3 |
| R7 | `extractVariation(base, pose)` | The reverse: the smallest set of overrides. `apply(base, extract(base, p))` equals `p` | missing | E3 |
| R8 | `diffPoses(a, b)` | Structured list: bone or field, plain-language joint, before, after. Compares solved joint angles, so `joints` and `aim` spellings of one position are equal | missing | E3 |
| R9 | `solvePose(pose)` | Skeleton with landmarks, synchronous without physics | has | E2 |
| R10 | `validatePose(pose)` | Issues with code, severity, **and data** (bone, side, measured value, limit), so the app can write its own sentence and offer a fix | partly: English sentence only | E4 |
| R11 | `renderSvg(pose, options)` | Any camera, size, style; addressable bones | has | E2 |
| R12 | Size-independent drawing | The same picture at 45 and at 300 units. **Today it is not:** in the `stick` style, hands, feet and trunk turn into thick blobs at sheet-cell size, because sheet pages draw in millimetres | broken, must be fixed first | E5 |
| R13 | `projectLandmarks(pose, camera, size)`, and back from picture point plus depth to space | Places the drag dots on the 2D figure and reads a finger position | partly: internal | E5 |
| R14 | `dragLandmark(pose, landmark, target, { planted, bothSides })` | Two-bone inverse kinematics for hand and foot, elbow and knee aiming, hips over planted feet, head aiming; respects joint ranges; whole degrees; no jumps for small moves; under 8 ms per call on a mid-range phone. A further option `maxTurn` says how far a bone may turn per call (E5-19) | has; the speed on a phone is not measured yet | new, E5 |
| R15 | `adjustJoint(pose, bone, channel, delta)` | One step in degrees, limited to the range, for joints given in `joints` or `aim` | partly: in the app | E4 |
| R16 | `borrowRegion(pose, donor, region)` | Regions arms, legs, upper body, head. Transfers relative to the chest or pelvis, so arms fit a tilted trunk | missing | new, E5 |
| R17 | `reachContact(pose, landmark)`, `limitJoint(pose, bone)` | The two one-tap fixes of the body check | missing | E5 |
| R18 | Plain words for joints and channels | Next to the anatomical terms: "Bend / Straighten". A movement without plain words gets no button. The words do not hold everywhere: with the arm out to the side a tap on its "Forward, then up" pair moves the arm by 0 degrees (arm at 90) or by 2.5 the opposite way (at 120), and with the leg at 85 a tap on "Toward chest" moves it by 0.44 instead of 5. There the Studio hides the pair or moves the limb about another axis. All cases: E9-19 | partly: anatomical terms only | E4 |
| R19 | Props bolster, chair, blanket | As props next to mat, block, strap, wall | missing | E5 |
| R20 | `layoutSheet`, `renderSheetPage` | Plus: notes, cues, `repeat`, `seconds`, `startSide`, per-step camera, "fit to N pages" | partly: grid and pages exist; notes and cues are in the data but not drawn | E7 |
| R21 | `sheetToPdf(sheet)` | Vector PDF as bytes, in the browser, with embedded font including letters such as ṇ, ś, ā. Needed to send a PDF from a phone. Gives `{ pdf, problems }`, so the page can say that a sheet needs more pages than it asks for | there | E7 |
| R22 | One bundled font for sheets | Text uses the device's sans-serif today, so page text differs between machines. An open-licence font is needed for R21 anyway | missing | E7 |
| R23 | `insertSections(target, source, choice, position)` | Brings needed poses along, renames colliding embedded ids, writes `derivedFrom`; merging is the case "all" | missing | E7 |
| R24 | `swapPose(sheet, steps, pose)` | Keeps side, count and note; removes poses no longer used | missing | E7 |
| R25 | `diffSheets(a, b)` | Added, removed, moved, changed steps and sections | missing | E7 |
| R26 | `packSheet(sheet, "pins" / "full", library, own)` | Two packings, one hash. "pins" for links and storage, "full" for files | there | E7 |
| R27 | `setPins(sheet, changes)`, `outdatedPins(sheet, library)`, `missingVersions(sheet, library)` | Accept a newer drawing; list where one exists; say which old ones to fetch | there | E7 |
| R28 | Library in the browser | List, get by id, variations of an asana, bundled sheets, and `getRevision(hash)` for old versions | partly: the old versions are there, in Node and as files of the site | E2, E6 |
| R29 | `searchPoses(query, poses)` | See section 10 | there | E6 |
| R30 | 3D viewer component | Mount in an element, set pose, get and set camera, pick and drag a landmark (events only, R14 does the maths), dispose | partly: in the app | E2 |

**Order of importance:** R12 (sheets look wrong today), R1 to R7 (the format), R14 (the editor), R21 (PDF on a phone).

## 8. What is not in version 1

| Step | What comes | When |
|---|---|---|
| **1** | Everything in section 6. Links and files, no server | the E9 tickets |
| **2** | Stored short links with preview and QR code on the handout; take over single changes from a newer version; GLB export; automatic backup into a chosen folder on browsers that allow it | after version 1 has been used for real classes |
| **3** | Device sync with a key, no account | when the counts in section 5 are reached |

Not planned: accounts, public gallery, payments (the current paywall seam `entitlements.ts` goes away), class timers, music, voice, video, scheduling, student management, an AI that writes sequences, pose from photo, native apps, languages other than English in the interface. The files allow any language in names, cues and notes.

## 9. Technology

**The time horizon belongs to the files, not to the app.** The app will be rewritten several times in 30 years. So the app stays small, has few dependencies, and contains no knowledge the engine or the format should have.

| Part | Decision | Reason |
|---|---|---|
| Language | TypeScript, strict | Same as the engine |
| UI | **Keep Preact and @preact/signals** | Small, already in use. JSX is the most portable component notation, so moving to React would be mostly mechanical |
| Build | Vite | Development tool only. The output is plain static files |
| 3D | `three` through `packages/three`, loaded on demand | Today the 3D scene chunk alone is 560 KB, the main bundle 514 KB (both uncompressed). A recipient reading a sheet must not load 3D |
| Storage | IndexedDB with an own wrapper of about 50 lines | Only get, put, delete, list and one transaction are needed |
| Hash and compression | Web Crypto and `CompressionStream` | Built into browsers |
| Dialogs, sliders | `<dialog>`, `<input type="range">`, `<details>` | Focus handling and keyboard come for free |
| Reordering | Pointer events, one module of about 150 lines, plus move buttons | HTML drag and drop is not made for touch. Rejected: a drag library for one list |
| Routing | An own hash router of about 100 lines: one table with the address, title and place of every page | Fragment links need the hash anyway. The router before it knew six pages and opened the library for every address it did not know |
| Offline | `vite-plugin-pwa`, switched from automatic to "ask first" updates | Build-time only, replaceable. Automatic updates needed a white-screen repair script |
| Styles | Plain CSS with custom properties, one token file | No CSS framework to migrate |
| Tests | Vitest for logic, Playwright for the flows, real browser storage, no mocks | House rule |
| Hosting | Cloudflare Pages, later one Worker and R2 | Static files can move anywhere |

Rejected: Svelte or Vue (own file formats and compilers), Web Components by hand (we would write our own framework), a UI kit (look and lifetime are not ours), native apps (two more code bases and store rules for a document editor).

**Layers in `apps/studio`:** `engine` (the only folder that imports asanakit packages), `store` (IndexedDB, versions, backup), `remix` (pure rules: copy, pins, import decisions), `share` (codec, file, share dialog), `ui` (building blocks), `screens` (one folder each). Screens may use everything, nothing may use screens. A test enforces it.

Runtime dependencies of the app: `preact`, `@preact/signals`, the asanakit packages. Any further one needs a written reason in the commit.

## 10. Accessibility and language

**Search.** `searchPoses` of the engine puts both sides, query and names, through the same rule: lower case, Unicode decomposition, combining marks removed, hyphens and spaces unified. Then the usual spellings of one sound are folded: `sh` and `s`, `ch`, `chh` and `c`, `th` and `t`, `v` and `w`, `y` and `i`, `ee` and `i`, `oo` and `u`, doubled and single letters, `ri`, `ru` and `r` after a consonant, `m` and `n` before a consonant. The word "pose" does not count.
- `Vīrabhadrāsana` and `virabhadrasana` find all Warriors, `Warrior 2` finds Warrior II. `shavasana`, `savasana` and `Śavāsana` find Corpse Pose. `vrikshasana` finds `Vṛkṣāsana`.
- Roman and Arabic numbers are equal (`warrior 2`, `warrior II`), as are the letter forms A, B, C, D and the words one to four.
- Order: the whole name is the query, then a name starts with it, then a later word starts with it, then a name contains it, then a name has all its words apart (`down dog`), then a translation, a family or a tag. Among equals the spelling that was typed goes first, then the name of which least is missing. One typing mistake in a longer word is forgiven only when nothing else is found, neither in the library nor in the own work; then the closest name goes first. The original spelling with diacritics is always what is shown and printed.

**Accessibility.** Target: WCAG 2.2 AA.
- Every drag has a way without dragging: Move up and down, more and less buttons.
- Every figure has a text alternative from the data: name, side, viewpoint. A step reads "Step 7, Warrior II, both sides, 5 breaths".
- Changes in the editor are announced: "Left knee, bent less, 45 degrees".
- Left and right are never told apart by colour alone. The letters L and R are always there.
- Sanskrit names are marked `lang="sa-Latn"`. Page language is English.
- Visible keyboard focus everywhere. Zoom to 200 percent without loss.

**Tone.** Short sentences and everyday words. "Edit", not "fork". "Front knee", not "shinL". Engine words appear only under "Precise".

## 11. Tickets (epic E9)

The tickets of the rebuild live in one place:
`docs/roadmap/E9-studio-rebuild.md`. They were written with this concept and moved there, so that the
roadmap is the single source of truth for work. The engine capabilities R1 to R30 of section 7 are mapped
to engine tickets in `docs/roadmap/E8-studio-concept.md`.

## Sources

Product pages describe what the vendors claim. No product was used hands-on. All pages read on 2026-12-25.

- Tummee: Yoga sequence builder, product tour 5. https://www.tummee.com/yoga-sequence-builder/product-tour/5
- Tummee: Yoga sequence builder, pricing. https://www.tummee.com/yoga-sequence-builder/pricing
- Sequence Wiz: Design effective yoga sequences with yoga sequence builder. https://home.sequencewiz.com/design-effective-yoga-sequences-with-yoga-sequence-builder/
- Pocket Yoga: Pocket Yoga Teacher. https://www.pocketyoga.com/apps/pocket-yoga-teacher
- Apple App Store: Yoga Sequence Builder - FLOW. https://apps.apple.com/us/app/id1498892121
- Yogidia: home page. https://www.yogidia.com/
- OriGym: Yoga sequence builders (review article, promotional). https://www.origym.co.uk/blog/yoga-sequence-builders/
- Yoga Strength Health (third-party blog): Yoga sequence builder, 2020-10. https://yogastrengthhealth.blogspot.com/2020/10/yoga-sequence-builder.html
- AshtangaYoga.info (AYI): Cheat sheets PDF. https://ayi.info/ashtanga-yoga/cheat-sheets-pdf/
- Jivamukti Yoga: Spiritual Warrior sequence. https://jivamuktiyoga.com/sw
- WebKit: Tracking Prevention in WebKit (7-day cap, home screen web applications). https://webkit.org/tracking-prevention/
- WebKit: Updates to Storage Policy, 2023-08-10. https://webkit.org/blog/14403/updates-to-storage-policy/
- Simon Willison: URL limits investigation, 2025-12-23. https://simonwillison.net/2025/Dec/23/url-limits-investigation/
- MDN: Navigator: share() method. https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share
- Cloudflare: R2 pricing. https://developers.cloudflare.com/r2/pricing/
- W3C: Understanding SC 2.5.7, Dragging Movements (Level AA). https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
- RFC Editor: RFC 8785, JSON Canonicalization Scheme, June 2020 (basis for the hash in R5). https://www.rfc-editor.org/rfc/rfc8785
- This repository: `src/model/schema.ts`, `src/model/sheet.ts`, `src/render/sheet-page.ts`, `editor/app/`, `poses/yoga/`. Sizes and the drawing defect in R12 were measured on 2026-12-25.
