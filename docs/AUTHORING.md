# Authoring poses

The bundled poses are in `packages/library/poses/`, one file per pose.

A pose is a YAML file. Nothing is drawn imperatively: you describe a body in 3D, and
asanakit solves and renders it - as an SVG/PNG from any camera, as an interactive 3D
viewer, or as a GLB model. This guide is written to be followed by a person or by a model.

## The coordinate system

The figure stands at the origin in anatomical neutral, **facing +z**, with **+x its own
left** and **+y up**. It is one unit tall (sole to crown). The ground is the plane `y = 0`.

All rotations are **degrees**.

## How a file begins

```yaml
asanakit: 3        # the version of the format; every other one is refused
kind: pose         # what the file is: pose, sheet, collection or backup
```

A pose inside a sheet may leave out these two lines. The YAML must be plain: no anchors (`&name`), aliases
(`*name`), tags (`!name`) or merge keys (`<<`), and no key twice. `asanakit validate`
checks files of any kind and tells every problem of each.

A file of a library holds one document. To hand on several, put them into one file `name.asanakit.yaml`, each after a line `---`; a
`collection` in front may list them (section 13.1 of `docs/spec/format-v3.md`). `asanakit validate` checks such a file too.

## The names of a pose

```yaml
name: Chair Pose                 # the common English name; every picture and list shows it
sanskrit: Utkaṭāsana             # the Sanskrit name in IAST letters
translation: Fierce Pose         # what the Sanskrit name means, word by word
aliases: [ Awkward Pose ]        # other names somebody may search for
```

Only `name` is required. Leave out what would repeat another name of the pose. A `translation` says nothing the
Sanskrit does not say; an English name in use that says something else is one of the `aliases`.

## The two ways to angle a bone

| Block | Meaning | Use it for |
|---|---|---|
| `joints:` | rotation **relative to the parent bone**, about the joint's own anatomical axes | small deviations from standing; twists |
| `aim:` | the **direction the bone points in**, seen from the figure as a whole | everything else |

### `aim`: directions

```yaml
aim:
  thighL: { azimuth: 0, elevation: -55 }     # down and forward
  spine:  { azimuth: 0, elevation: 40 }      # leaning forward, 40° above horizontal
  upperArmR: { azimuth: -90, elevation: 0 }  # straight out to the figure's right
```

- `azimuth` - which way the bone points on the compass of the body: `0` = the figure's
  facing direction (+z), `90` = the figure's **left**, `-90` its right, `180` backward.
- `elevation` - how far it rises: `90` = straight up, `0` = horizontal, `-90` = straight down. It must always be
  given; without `azimuth` the bone points forward.
- `twist` (optional) - rotation about the aimed bone, with the sign it has in `joints`: positive is external
  rotation of an arm or a leg on either side, and a turn to the figure's left for the trunk. It moves no end of the
  bone, but it turns the knee, the elbow, the palm, the face and the muscles.

"The front thigh points forward and 55° down" is something you can reason about and check
by eye. Chaining five relative rotations is not. **`aim` is what you want almost always.**

A bone listed in `aim` ignores its parent's rotation. Its **children still hang off
it**, so pinning the thigh and then flexing the knee with `joints: {shinL: 40}` works
exactly as you would expect.

**Directions turn with the root.** They are the directions the bones have while the root is not turned: `yaw`, `pitch`
and `roll` then turn the finished figure in one piece. So `yaw: 90` shows the same asana facing the other way, and no bone
needs a change.

> **The single most common mistake:** you tip the figure with `root.pitch` and expect the aimed legs to stay on the
> floor. They tip with it. To fold forward, leave the root alone and aim the pelvis, the spine and the head. Turn the root
> when the whole body lies, hangs upside down or faces another way.

**When does an aimed bone need `twist`?** Without it a limb aimed forward, up, back or down is turned as pure flexion
turns it, which is mostly right. A leg that opens to the side or is folded on the floor often needs one: the front of a
bent thigh has to face the way the knee points. An arm straight out to the side has its palm up; `twist: -90` turns the palm
forward, as `abduct: 90` does. Look at the pose in the `anatomy` style; the thigh muscles show it.

### `joints`: anatomical rotations

A bare number is pure **flexion** - the joint bending the way anatomy names it:

```yaml
joints:
  forearmL: 90          # elbow bends 90° (forward - the only way an elbow goes)
  shinR: 60             # knee bends 60° (backward - the only way a knee goes)
```

The object form speaks the full anatomical vocabulary - every axis by both of its names:

```yaml
joints:
  upperArmL: { abduct: 90 }                          # arm straight out to the side
  thighR:    { flex: 45, abduct: 30, twist: 20 }
  upperArmR: { extend: 30 }                          # arm reaches behind the body
  thighL:    { adduct: 15, internalRotation: 10 }
```

- `flex` / `extend` - flexion and extension. Flexion is forward bend for hips/arms/spine,
  backward for knees, toes-up (dorsiflexion) for ankles; extension is its opposite. The
  girdle bones (`clavicle`, `hip`) swing forward on `flex` (protraction).
- `abduct` / `adduct` - away from / toward the midline, on either side. Center bones lean
  toward the figure's left on positive `abduct` (lateral flexion). The girdle bones rise on
  `abduct` (elevation).
- `twist`, or `externalRotation` / `internalRotation` by name - rotation about the bone.
  Positive `twist` is external rotation (toes/palms turn outward); for center bones,
  turning toward the figure's left (axial rotation). On a foot it is eversion, about the
  length of its sole; on the girdle bones anterior rotation (the upper edge rolls forward).

Naming both directions of one axis (`flex` AND `extend`) is a contradiction and fails
loudly. The signs of a limb count from its own side of the body, so its mirror image is the same
numbers with L and R swapped. A trunk bone leans and turns the other way with the opposite sign.

### How classic movement terms map onto the format

| You say | You write |
|---|---|
| hip flexion / extension | `thighL: { flex: … }` / `{ extend: … }` |
| knee flexion | `shinL: 60` (knees only flex; the validator rejects the other way) |
| tibial rotation (turning the shin of a bent knee) | `shinL: { externalRotation: … }` / `{ internalRotation: … }` |
| ankle dorsiflexion / plantarflexion | `footL: { flex: … }` / `{ extend: … }` |
| foot abduction / adduction (toes out / in) | `footL: { abduct: … }` / `{ adduct: … }` |
| foot eversion / inversion (sole faces out / in) | `footL: { twist: … }`, positive / negative |
| turnout from the hip | `thighL: { externalRotation: … }` |
| shoulder flexion (arm forward-up) | `upperArmL: { flex: … }` |
| shoulder abduction (arm sideways-up) | `upperArmL: { abduct: … }` |
| shoulder internal/external rotation | `upperArmL: { internalRotation: … }` / `{ externalRotation: … }` |
| elbow flexion | `forearmL: 90` |
| forearm pronation | `forearmL: { internalRotation: … }`: 0 is palm forward and fully supinated, 90 is thumb forward, 170 is full pronation, the end |
| wrist flexion (toward the palm) / extension | `handL: { flex: … }` / `{ extend: … }` |
| wrist radial / ulnar deviation (toward the thumb / the little finger) | `handL: { abduct: … }` / `{ adduct: … }` |
| scapular elevation (shrug) / depression | `clavicleL: { abduct: … }` / `{ adduct: … }` |
| scapular protraction / retraction | `clavicleL: { flex: … }` / `{ extend: … }` |
| lumbar flexion (forward fold) / extension (backbend) | `spine: { flex: … }` / `{ extend: … }` |
| thoracic extension (the arch of a backbend) | `thorax: { extend: … }` |
| spinal lateral flexion (side bend) | `spine: { abduct: … }` (positive = toward the figure's left) |
| spinal / cervical rotation (twist) | `thorax: { twist: … }`, `neck: { twist: … }` |
| hip abduction / adduction | `thighL: { abduct: … }` / `{ adduct: … }` |
| pelvic tilt, anterior / posterior | `pelvis: { flex: … }` / `{ extend: … }` |
| hip hike / hip drop (one side of the pelvis up / down) | `hipL: { abduct: … }` / `{ adduct: … }` |
| pelvic protraction / retraction (one side forward / back) | `hipL: { flex: … }` / `{ extend: … }` |

### The root

```yaml
root:
  yaw: 90       # turn the whole figure toward its left
  pitch: 40     # tip it forward (90 = horizontal, face down)
  roll: -65     # cartwheel it sideways (positive lifts the left side, negative drops it)
  position: [0, 0, 0]
  scale: 1
```

## Bones you can angle

```
pelvis  spine  thorax  neck  head
clavicleL/R  upperArmL/R  forearmL/R  handL/R
hipL/R  thighL/R  shinL/R  footL/R
```

**The trunk is two bones.** `spine` is the lumbar segment and `thorax` is the ribcage
above it, and the difference is not decoration: with one bone from pelvis to chest, a
deep backbend has no thoracic arch to spend its curve on and spends it in the NECK
instead. Arch the thorax and the ribcage carries it, which is what a ribcage is for.
The lumbar spine flexes and extends freely and barely rotates; the thorax is the
opposite, because ribs. `lint` checks the neck against the thorax, not against the
lumbar spine below it.

A pose that says nothing about the thorax gets a thorax in line with the spine, which
is exactly the figure it would have drawn before - so nothing needs re-authoring.

Rotating a bone rotates everything below it. Feet rest pointing forward, dropped 20°
toward the floor; a **flat standing foot wants `aim: { azimuth: …, elevation: -20 }`**, as long as the root is not tipped,
or a matching dorsiflexion. The bone runs from the ankle down to the toe, so with `elevation: 0` the heel is in the floor.

In the styles with a body a hand has a palm and a thumb. At rest the palms face forward. A hand that
presses on the floor needs a `twist` of the forearm, or its palm faces up.

## Landmarks you can point at

Used by `contact`, `expect`, annotations and props:

```
hipCenter waist chest neckBase headCenter headTop
shoulderL/R elbowL/R wristL/R handTipL/R
hipJointL/R kneeL/R ankleL/R toeL/R
```

## The camera

The pose is 3D; a picture of it needs a viewpoint:

```yaml
camera: side                              # front | back | left | right | side | three-quarter | top | bottom
camera: { azimuth: 30, elevation: 15 }    # or any orbit angle
```

The side views (`left`, `right`, `side`) are cheated **6° off square**, the way an
aircraft three-view is drawn: a dead-on profile hides the far arm and the far leg
exactly behind the near ones and loses half the body. An exact profile is one number
away - `camera: { azimuth: -90 }`.

This is only the pose's **default**. `--camera` on the CLI overrides it, and every camera
shows the same body: `asanakit render pose --camera back` needs nothing re-authored.
Camera azimuth 0 looks at the figure's front; positive azimuth walks toward the figure's
left; `side` is the classic profile with the figure facing picture-right.

## The side a pose shows

```yaml
shows: left        # or right: which side of the asana this figure is
```

A pose that is not the same on both sides must say which side it shows, and a pose that is the same must not.
`asanakit lint` compares the solved figure with its own mirror image and reports both mistakes. Where the figure
stands in the room and which way it faces do not count; a body lying on its side has a side.

A file holds one side only. The other one is made from it: a step of a sheet with `side: left` or
`side: right` draws the figure as it is written when that is the side it `shows`, and mirrored otherwise, with its
contacts, claims, props, annotations and its camera, so both sides show the same of the asana.
`side: both` draws the two one after the other. The right side comes first, or the one a sheet names in
`startSide: left`. A step that asks for a side of a pose without `shows` is an error.
The `camera` of a step is written for the side the pose shows, like the one of the pose, and is mirrored for the other one:
with `camera: left` the mirrored figure is seen from its right. Only `--camera` on the command line counts for every figure as it is.

## Physics, when necessary

The option `--settle` of the CLI drops the solved figure onto the ground plane with a real
physics engine (Rapier) and lets it rest on its true support instead of the naive
lowest-point shift. Settling preserves the authored pose exactly; only the figure's
position and orientation change.

## Contact points: the thing that keeps you honest

```yaml
contact: [toeL, toeR, handTipL, handTipR]
```

This is the pose's claim about which parts of the body are on the floor. `asanakit lint`
checks it against the solved figure and fails if a hand that was supposed to reach the mat
is hovering 9 cm above it. **Every pose must declare its contact points.**

## What must be true of the asana

A body can be possible and still be another asana: a Lotus whose feet lie beside the thighs breaks no joint. `expect`
says what makes the pose this one, and `asanakit lint` fails on every claim that is false, with what it measured and
the limit:

```yaml
expect:
  - { touch: [ankleL, hipJointR], within: 0.14 }   # at most this far apart; without a limit 0.05
  - { apart: [ankleL, ankleR], atLeast: 0.6 }      # a stance: at least this far apart
  - { onFloor: kneeL }                             # within 0.035 of the floor
  - { offFloor: hipCenter, atLeast: 0.15 }         # at least this high; without a limit 0.05
  - { level: [hipCenter, chest] }                  # heights within 0.03
  - { stacked: [kneeL, ankleL] }                   # the first above the second, within 0.05 seen from above
  - { straight: kneeR }                            # a knee or elbow, bent at most 10 degrees
  - { bent: kneeL, atLeast: 80 }                   # bent at least so many degrees; without a limit 30
  - { twist: 30 }                                  # chest against hips; positive to the figure's left
  - { faces: up }                                  # up: on the back, down: on the front
```

The list shows every relation once; no real pose keeps all of them. One entry is one relation. `within` and `atLeast`
replace its usual limit. Lengths are parts of the body height, so 0.05 is about 8 cm on a person; `straight` and
`bent` count degrees. Claims never move the figure. Write them from the reference, not from the figure you have drawn,
or they only repeat its mistakes. Take the few that define the asana: three good ones are better than ten. In a pose
without `shows` both sides are equal, so a claim about the left one is enough. Section 8 of `docs/spec/format-v3.md`
defines each relation exactly.

## What a teacher adds

All of it is optional, and none of it changes the figure:

```yaml
counterposes: [ balasana, savasana ]         # ids of poses that balance this one
cautions:
  - Keep the head still while the hips are up
modifications:
  - text: Rest the pelvis on a block         # an easier or another way to do it
    prop: block                              # optional: the type of the prop it needs
references:
  - { book: Title of the book, page: 12 }    # page and plate (the number of the picture) are optional
review:
  status: reviewed                           # draft or reviewed
  date: 2026-12-24                           # reviewed needs the day and
  reference: Title of the book, page 12      # what the figure was compared with
updated: 2026-12-25                          # day of the last change
by: Your name
```

A date is a day that exists, written `YYYY-MM-DD`. Every counterpose must be a pose: `asanakit lint` looks the ids up in
the library in use and among the poses it checks in the same call. The library is the bundled one, or the folder named with
`--lib`, also for a pose file that lies elsewhere. A folder with a counterpose nobody has is refused as a whole, like one
with any other wrong file.

The bundled poses have no `cautions` and get none: health advice needs a qualified person.

## A variation of another pose

A pose can name a base and say only what differs:

```yaml
asanakit: 3
kind: pose
id: trikonasana-soft-neck
name: Triangle, Soft Neck
extends:
  id: utthita-trikonasana
  hash: "sha256:..."       # which exact base; leave it out and lint tells you the line to add
difficulty: 1
drishti: null              # null takes a value of the base away
figure:
  joints:
    neck: 0                # the base aims neck and head; now they follow the spine
    head: 0
```

- Everything you leave out comes from the base, but not its `review`, `updated`, `by` and `x-` keys.
- `root`, `muscles`, `joints` and `aim` merge entry by entry. A bone is replaced as a whole, and one you give in `joints` leaves
  the `aim` of the base, or the other way round. Lists such as `cues`, and `camera`, are replaced as a whole.
- The base must be a whole pose. For a variation of a variation, name the same base and give all differences.
- The base is looked up in the bundled library, or in the folder named with `--lib`. Between files of one folder you may leave
  out the `hash`.
- When the base has changed since, the commands still draw the pose and say so. Look at it, then write the new hash.

`asanakit validate` checks how the file is written; `lint` also needs the base.

## Where a copy comes from

A copy of a pose or a sheet has an `id` of its own and names what it was made from, the nearest parent first:

```yaml
derivedFrom:
  - id: trikonasana-soft-neck
    name: Triangle, Soft Neck
    hash: "sha256:..."     # its exact content when the copy was made
    by: Ada                # optional: who made it
```

`fork` and `forkVariation` in the API write this list. It changes neither the figure nor the picture. When you copy a file by hand, leave out
`review`, `updated` and `by`: they speak of the original. Never change an entry that is there; it is somebody's credit.
A variation needs no entry for its base, because `extends` names it. A section of a sheet can have the same list.

## The loop

```bash
asanakit lint my-pose                                    # anatomy, contact, side and claims
asanakit render my-pose -o out/p.png -w 500 -h 500
asanakit view my-pose --open                             # orbit it in 3D
```

Every joint has a range (`packages/engine/src/anatomy/rom.ts`). Lint warns when an angle under
`joints` is outside it and fails when it is more than 10 degrees outside, or when the joint has
no such movement at all, such as a knee moved sideways.

**Lint measures aimed bones too.** It takes the angles of their joints from the solved figure and compares them with the same
ranges, with a slack of 1 degree. A knee or an elbow that bends the wrong way is an error, everything else a warning for now. Four things to know when
you read such a finding:

- A `twist` you wrote counts. Without it, or with `twist: 0`, which is the same, an arm or a leg may be turned about itself as it likes, and lint turns the
  whole limb to where a body comes nearest to it. What it still reports is wrong however the bones are turned, so change a direction.
- It names the joint where the least is missing. When a thigh points forward and its shin straight out to the side,
  that is the hip, which would have to turn by 90 degrees, and not the knee.
- In the trunk every turn counts, written or not, because the shoulders and the hips show it. The pelvis is not measured: it
  has no bone to turn against. Neck and head are measured together, against the chest.
- A thigh or an upper arm that points almost straight out to the side (within 10 degrees) has no clear border between flexion
  and twist. Lint shares the turn between the two as it suits the joint.

Then **look at it - from more than one angle**. Lint proves the pose is physically
possible; only your eye proves it is the right posture. Iterate until both agree.

## A complete example

```yaml
asanakit: 3
kind: pose
id: adho-mukha-svanasana
name: Downward-Facing Dog
sanskrit: Adho Mukha Śvānāsana
family: inversion
difficulty: 2
description: An inverted V. Hips lift back and up, heels press down.
tags: [ashtanga, surya-namaskara-a, inversion]
breath: exhale
drishti: nabhi
cues:
  - Lift the sit bones, lengthen the spine
contact: [toeL, toeR, handTipL, handTipR]
camera: side
figure:
  grounded: true
  root:
    pitch: 138                                   # the whole figure tips forward until the hands are down
  aim:                                           # and so these directions are those of a body still upright:
    thighL: { azimuth: 0, elevation: 13 }        # the legs fold against the trunk
    thighR: { azimuth: 0, elevation: 13 }
    shinL: { azimuth: 0, elevation: 13 }         # straight leg: the shin goes on where the thigh points
    shinR: { azimuth: 0, elevation: 13 }
    footL: { azimuth: 180, elevation: 62 }
    footR: { azimuth: 180, elevation: 62 }
    spine: { azimuth: 0, elevation: 90 }         # straight up in the body, a ramp to the hands in the picture
    neck: { azimuth: 0, elevation: 90 }
    head: { azimuth: 0, elevation: 90 }          # the head hangs between the arms, in line with the spine
    upperArmL: { azimuth: 0, elevation: 88 }     # the arms carry on the line of the spine to the floor
    upperArmR: { azimuth: 0, elevation: 88 }
    forearmL: { azimuth: 0, elevation: 88 }
    forearmR: { azimuth: 0, elevation: 88 }
    handL: { azimuth: 180, elevation: 50 }       # palm flat
    handR: { azimuth: 180, elevation: 50 }
props:
  - type: mat
muscles:
  engaged: [deltoid, triceps, quadriceps, serratus]
  stretched: [hamstrings, gastrocnemius, latissimus]
```

## A practice sheet

```yaml
asanakit: 3
kind: sheet
id: monday
name: Monday, easy
print: { orientation: landscape, columns: 5 }   # how it looks on paper; every part may be left out
sections:
  - name: Arrive
    steps:
      - { pose: tadasana, breath: inhale, count: 5 }
      - { pose: virabhadrasana-b, side: both, seconds: 30, note: soft shoulders }
poses:
  - { id: tadasana, hash: "sha256:..." }          # a pin: exactly this content
  - id: virabhadrasana-b                          # or the pose itself, whole or with `extends`
    name: Warrior II
    # ...
```

Every pose a step names must be in `poses`, so nobody has to guess what a sheet shows. A step has a `count` of breaths or
`seconds`, never both. A pin finds its pose in the library in use (`--lib`), and only with exactly that content: a pose
that is missing or has changed is an error. Leave the hash out and asanakit tells you the right one. Only the sheets inside
a library, as in `packages/library/poses/yoga/sheets`, name its poses without a hash, because both are published together.

`asanakit sheet --spec monday.sheet.yaml -o monday.html` makes the paper pages. `--paper`, `--style` and `--columns` change them for one
print and leave the file as it is.

You need not guess how many figures go in a row. `columns: { pages: 1 }` finds the number with which the sheet fits on one page
and the figures are largest; `--pages 1` does the same for one print and leaves the file alone. A sheet that is too long for it gets
as few pages as it can have, and asanakit tells you how many.

Your words are printed in full. They break into lines, and a row of figures gets as high as its longest words need. What a step
prints is chosen in `print`, with one switch for each thing:

```yaml
print:
  show:
    sanskrit: true    # the Sanskrit name
    numbers: true     # 1, 2, 3 ...
    breath: true      # the sign for the breath: inhale up, exhale down
    count: true       # "5 breaths", or the `seconds` as a time: "30 s", "1:30 min". One breath is not printed
    side: true        # L or R, for a step with a side
    notes: true       # the `note` of the step
    cues: false       # the cues of the pose. They are long, so they are the one thing to switch on
```

These are the defaults, so a sheet without `show` prints everything but the cues. The `description` stands below the name of
the sheet, and a section with `repeat: 3` says "× 3" once, at the right end of its title.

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
  size (`scale`, `width`, `length`, `height`, `thickness`, `radius`) is at least 0.0001, and an `elevation`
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

## Reference

- `asanakit vocab` prints every word the format has a list for: joints, landmarks, muscles, styles, cameras, breaths,
  sides, gazes (`drishti`) with plain words, recommended families and paper sizes.
- `asanakit schema` prints the JSON Schema for the format.
- Props: `mat`, `ground`, `block`, `strap`, `wall`, `bolster`, `chair`, `blanket`.
  - `bolster`, `chair` and `blanket` stand on the floor at `at: [x, z]` and are turned by `yaw`, like the mat. All other
    values have the measures of a real one: `{ type: chair }` is a whole chair.
  - `y` lifts one onto something else: `{ type: blanket, y: 0.25 }` lies on the seat of a chair.
  - A prop never moves the figure. Bend the joints until the body touches it, and look from the side: the default seat is
    at 0.25, the top of a bolster at 0.13, of a blanket at 0.02.
  - A `wall` goes through the point `at: [x, z]`, and `yaw` says where its face looks: `{ type: wall, at: [0, -0.2] }` is
    behind the back of a figure that faces the front. A picture shows as much of it as the figure needs.
  - A `block` bears its landmark, `{ type: block, at: handTipL }` a hand. Bring the hand to the height of the block, 0.12 by
    default: under a lower hand the block stands on the floor and the hand is inside it.
  - A `strap` hangs from one landmark to another. `ground` is a round piece of the floor: a line from eye level, a circle
    from above.
  - At `yaw: 0` a bolster lies lengthwise under the spine, at `yaw: 90` across it. A chair looks the way the practice faces.
- Annotations: `angle`, `line`, `plumb`, `arrow`, `label`, `point`.
- Muscles for `engaged`/`stretched`: run `asanakit vocab`.
