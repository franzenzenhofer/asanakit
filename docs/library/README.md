# The rules of the bundled library

For whoever adds or changes a pose in `packages/library/poses`. How a pose is written at all is in [AUTHORING.md](../AUTHORING.md), what each
one was compared with in [references.md](references.md), how a batch of new ones is made in [new-asana.md](new-asana.md), and what is still open in [review-2026-12.md](review-2026-12.md).

A pose is `packages/library/poses/yoga/<family>/<id>.pose.yaml`, a sheet `packages/library/poses/sheets/<id>.sheet.yaml`. The folder is the
`family` of the pose and the file name its `id`; a test compares them.

## The names of a pose

A `translation` says nothing the Sanskrit does not say. An English name in use that says something else is one of the `aliases`. The search does
not count the word "Pose", so Camel needs no alias Camel Pose.

- No two poses share a name, a Sanskrit name or an alias. Two postures are called Bridge Pose: the one on the shoulders has the
  name, and the one on the crown of the Ashtanga series is called by its Sanskrit name.
- Every alias is written on a page that [references.md](references.md) names. A name nobody uses helps nobody.

### The id

The `id` is made from the `sanskrit` line, by one rule. `tests/library/names-and-tags.test.ts` makes it the same way and compares.

- **Letters:** those of Light on Yoga, without the marks; the same letters for an asana that is not in the book. `c` is `ch`, `ś` and
  `ṣ` are `s`, `ṛ` is `r`, `au` is `ou`, the word `dvi` is `dwi`: `chaturanga-dandasana`, `salabhasana`, `vrksasana`, `krounchasana`. No
  `sh`, and no spelling "most people use": the search finds those. All small, a hyphen for each space.
- **Forms:** `-a`, `-b` when the Ashtanga series letters the form (`marichyasana-c`), otherwise `-i`, `-ii` when the book numbers it
  (`simhasana-ii`). When neither does, a word says what is different: `vasisthasana-leg-raised`. Never a letter or a number of our own.
- **No bare id beside a lettered or numbered one.** The first form has its letter or number too: `vrschikasana-i`, `vrschikasana-ii`.
- **Inside another asana:** `-in-` and its name, as in the book: `pindasana-in-sirsasana`.
- **English** only when the pose has no `sanskrit` line.

Three names are spelled by the book in a way its own Sanskrit does not give, and keep the spelling of the book: `ruchikasana`, `samasthiti`,
`tiriang-mukhottanasana`. Bundled ids that are older than this rule stand in two lists in the test. The lists only get shorter: a new asana never goes in.
When one of these is a bare id, the new form beside it has its right number all the same, and the bare one is renamed later. After the
launch no id changes, because sheets name it.

The test does not see two things. `sirsasana` is form I of `salamba-sirsasana-ii` and `salamba-sirsasana-iii`, under another name. And the index of
the book joins words that we divide: Urdhva Prasarita Ekapadasana, Laghuvajrasana, Trianga Mukhaikapada Paschimottanasana. Both are
decided when the old ids are renamed.

Why these letters: Light on Yoga names about 200 asanas and Yoga Mala about 40, and nearly all bundled ids had them already. Yoga Mala writes `sh`
for both sounds.

| `sanskrit` | Light on Yoga | Yoga Mala |
|---|---|---|
| Pādāṅguṣṭhāsana | Padangusthasana | Padangushtasana |
| Utthita Pārśvakoṇāsana | Utthita Parsvakonasana | Utthita Parshvakonasana |
| Pārśvottānāsana | Parsvottanasana | Parshvottanasana |
| Paścimottānāsana | Paschimottanasana | Paschimattanasana |
| Pūrvottānāsana | Purvottanasana | Purvatanasana |
| Jānu Śīrṣāsana | Janu Sirsasana | Janu Shirshasana |
| Marīcyāsana | Marichyasana I to IV | Marichyasana (A) to (D) |
| Upaviṣṭha Koṇāsana | Upavistha Konasana | Upavishta Konasana |
| Śīrṣāsana | Sirsasana | Shirshasana |
| Prasārita Pādottānāsana | Prasarita Padottanasana I, II | Prasarita Padottanasana (A) to (D) |
| Caturaṅga Daṇḍāsana | Chaturanga Dandasana | - |
| Ardha Candrāsana | Ardha Chandrasana | - |
| Adho Mukha Śvānāsana | Adho Mukha Svanasana | - |
| Śalabhāsana | Salabhasana | - |
| Uṣṭrāsana | Ustrasana | - |
| Vṛkṣāsana | Vrksasana | - |
| Vṛścikāsana | Vrschikasana I, II | - |
| Krauñchāsana | Krounchasana | - |
| Dvi Pāda Śīrṣāsana | Dwi Pada Sirsasana | - |
| Eka Pāda Kauṇḍinyāsana | Eka Pada Koundinyasana I, II | - |

The middle column is from a reader's [index of Light on Yoga](https://yogaman101.com/loyi3.htm), the right one from the contents of Yoga Mala
at a bookseller (YM in [references.md](references.md)). Nobody compared them with the printed books. Where the index contradicts itself, its
spelling with marks counts: it has Ṣanmukhī and Sammukhi, and the id is `sanmukhi-mudra`.

## The family and the tags

`family` is the one shelf a pose stands on, and in the library its folder. The first line that fits decides:

1. What stands on its head, its shoulders or its arms: `arm-balance`, `arm-support` (hands or forearms and the feet), `inversion`.
2. What the spine does, when the pose is about it: `twist`, `backbend`, `forward-fold`, whether the figure stands or sits.
3. `restorative` for a pose made to rest in, `core` and `transition` for work on hands and knees or on the sit bones.
4. What it stands on: `standing`, `seated`, `supine`.

`tags` say what no other field says. Not the family, which the search reads too, not a sheet or a style of yoga, not the level
(`difficulty`), not a muscle (`muscles`) and not that a pose has two sides (`shows`). A pose without a tag is fine. The bundled
poses use the words of the [table of tags](../AUTHORING.md#tags) and no other.

A muscle that works or is stretched on one side of the body only gets the letter of that side: `quadricepsL`. The bare name means both sides.
A bare name stands in both lists only when the two halves of the body do different things with it and nobody has said yet which does what: in a twist one
side of the waist turns the trunk and the other gets longer, in the third warrior the hamstrings lift one leg and are stretched in the other.
Otherwise choose the one a teacher would name. `tests/library/names-and-tags.test.ts` has the reason for each pose that has the same side of a muscle twice.

## The side

Every pose shows its right side. What "right" means for each asana is written in "Which side is right" in [references.md](references.md).

## The camera

A teacher has to know the asana from its small default picture. One rule for all of them:

1. **A figure drawn from the side is seen from its right, so it faces picture-right.** Every pose shows its right side, so the
   black limbs are then the near ones and the grey ones the far ones. A figure lying on its back has its head on the left. For
   most poses this is `side`; a figure that stands on its head with `yaw: 180` needs `left` for the same view.
2. **A figure that opens to the side is seen from where its chest looks**: the triangle, the side angle and the second warrior from
   the front, the side plank from `left`. There the right leg or the head points to picture-left, because the chest comes first.
3. **A pose that is folded on the floor is seen from 30 degrees above**: a fold over a straight leg from `azimuth: -60`, all of
   them from the same place, so that a row of a sheet reads as one series. When a leg in half lotus would hide behind the raised
   one, `-30`. With a bind behind the back, as in yoga-mudra, `-120`: only from there one sees it. A seat with crossed legs and a fold between wide legs from `azimuth: 0`.
4. **A lying pose whose limbs spread on the floor is seen from its right and from 45 degrees above, slantwise**: from `azimuth: -60` on the back,
   from `-120` on the front, so that the head is always the far end and higher in the picture. Never from straight above: in a small picture
   a figure seen so stands. The mat then is an upright strip and not a floor.
5. When two views fit, take the one that shows more of the length of the limbs named in `expect`, and look at both.

Why picture-right: the photo chart of the Ashtanga Yoga Centre of Toronto (AYCT in [references.md](references.md)) has its sun
salutations, its seated folds and twists and its boat that way, the lying ones with the head on the left, and the seated folds
from one place, a little before the figure and above it. Its triangles and side angles lead to the left with the chest to the
viewer. Three of its pictures differ from the rule and face left: Parsvottanasana, the first warrior of the standing part and the
half headstand.

Two sides of an asana on a sheet are always a mirrored pair: `R` faces picture-right and `L` picture-left, or the other way round
in a pose that opens to the side. `tests/library/cameras.test.ts` measures these rules on the solved figures. One pose is seen
from its left although its chest does not open that way: in eka-pada-rajakapotasana the front shin lies across to the left, and
only from there both legs show their length.

## Variations

A bundled pose is written as a variation when three things hold: a teacher calls it a form of the other one (a stage A, B or C, or
the same stance with other arms), whole limbs of it are the same to the degree, so that a correction of the base reaches it, and
the file gets clearly shorter. A posture with a name of its own that only looks alike stays whole. `tests/library/variations.test.ts`
has the list. Never change a figure to make a pair fit.

## No cautions

The bundled poses have no `cautions` and get none: health advice needs a qualified person.

## How asanakit writes a file

You may write a file in any order and style that YAML allows. When asanakit writes one (the
Studio's drafts, downloads and share links, and `serializePose` and `serializeSheet`
in the engine), there is exactly one text for one content:

- **Keys** come in the order of the schema (`packages/engine/src/format/schema.ts`), bones in
  the order of the rig: trunk, left arm, right arm, left leg, right leg.
- **Defaults are left out**, because reading fills them in again. `grounded: true` disappears, and
  `{ azimuth: 0, elevation: -50 }` becomes `{ elevation: -50 }`. The `elevation` has no default, so a bone
  pointing straight ahead and level reads `handL: { elevation: 0 }`. A bone that is left out follows its parent.
- **Numbers** are rounded to six decimals: a millionth of a degree or of the body's height. They have no
  trailing zeros, no exponent and no `-0`. Whatever can be read can be read again after writing: so a
  size has a smallest value, which the tables of fields show, and an `elevation`
  that rounds to 90 or -90 is straight up or down and takes no `azimuth`.
- **Lines:** one line for each bone in `joints` and `aim`, for each claim in `expect`, for each step, and for a list of single
  words or numbers. Everything else has a line per key. Lines are never wrapped, and text is quoted
  only where YAML needs it.
- **Comments are lost.** They are not part of the content. What must stay belongs in `description`.
- **The bundled files are written this way**, and a test compares each with what `serializeDocument` gives for it.
- **A key the format does not know is an error**, for reading and for writing, and the message gives its path and its line:
  `figure.joints.upperArmL.abducton (line 7): the format has no such key; did you mean "abduct"?` Only a key that starts with `x-` may be added, in
  any map. It is for notes of other programs: asanakit does nothing with it, keeps its value as it is, and
  writes it after the other keys of its map.

## After a change

Two more commands belong to the same commit: `npm run golden:update` stores the new pictures and the skeleton, and `npm run revisions:update` keeps
the new version beside the published ones, so that a sheet that was made with an earlier version still finds its drawing. Run the second one
again after a rebase. `npm run look -- <id>` draws a bundled pose from four sides at once.
