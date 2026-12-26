# Authoring poses

The bundled poses are in `packages/library/poses/yoga/<family>/<id>.pose.yaml`, one file per pose, and the sheets in
`packages/library/poses/sheets/<id>.sheet.yaml`. The folder is the `family` of the pose and the file name its `id`; a test compares them.

A pose is a YAML file. Nothing is drawn imperatively: you describe a body in 3D, and
asanakit solves and renders it - as an SVG/PNG from any camera, as an interactive 3D
viewer, or as a GLB model. This guide is written to be followed by a person or by a model.

The tables between `generated` comments are written from the code by `npm run docs:update`; do not edit them by hand.

## The coordinate system

The figure stands at the origin in anatomical neutral, **facing +z**, with **+x its own
left** and **+y up**. It is one unit tall (sole to crown). The ground is the plane `y = 0`.

All rotations are **degrees**.

## How a file begins

```yaml
asanakit: 3        # the version of the format; every other one is refused
kind: pose         # what the file is; the words are listed under "Words and lists"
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
translation: Powerful, fierce    # what the Sanskrit name means, word by word
aliases: [ Awkward Pose ]        # other names somebody may search for
```

Only `name` is required. Leave out what would repeat another name of the pose. A `translation` says nothing the
Sanskrit does not say; an English name in use that says something else is one of the `aliases`. The search does not count the word
"Pose", so Camel needs no alias Camel Pose.

For the bundled poses two more rules hold, and a test watches the first:

- No two poses share a name, a Sanskrit name or an alias. Two postures are called Bridge Pose: the one on the shoulders has the
  name, and the one on the crown of the Ashtanga series is called by its Sanskrit name.
- Every alias is written on a page that `docs/library/references.md` names. A name nobody uses helps nobody.

The `id` is the Sanskrit name in plain letters: small, a hyphen between the words, no accents. `c` is written `ch`, so `caturaṅga`
is `chaturanga`. `ś` and `ṣ` are `s` in the ids of the library, as most books print them (`savasana`, `sirsasana`), and `sh` where
the word is mostly met that way: `ashtanga-namaskara` and `uttana-shishosana`. `ṛ` is `r`: `vrksasana`. A form of a posture has
its letter at the end. A posture without a Sanskrit name in use has its English one: `high-lunge`, `forearm-plank`. An id never
changes for the sake of spelling, because sheets name it, and the search finds every usual spelling anyway.

## The family and the tags of a pose

`family` is the one shelf a pose stands on, and in the library its folder. The first line that fits decides:

1. What stands on its head, its shoulders or its arms: `arm-balance`, `arm-support` (hands or forearms and the feet), `inversion`.
2. What the spine does, when the pose is about it: `twist`, `backbend`, `forward-fold`, whether the figure stands or sits.
3. `restorative` for a pose made to rest in, `core` and `transition` for work on hands and knees or on the sit bones.
4. What it stands on: `standing`, `seated`, `supine`.

`tags` say what no other field says. Not the family, which the search reads too, not a sheet or a style of yoga, not the level
(`difficulty`), not a muscle (`muscles`) and not that a pose has two sides (`shows`). A pose without a tag is fine. The bundled
poses use these words and no other; your own files may use any:

<!-- generated:tags -->

| Tag | The figure |
| --- | --- |
| `balance` | balances on one leg, the sit bones, the hands or the head |
| `bind` | a hand goes behind the back and holds the other hand, an arm or a foot |
| `cat-cow` | one half of the exercise that goes back and forth between the cat and the cow |
| `hip-opener` | turns or spreads a thigh far out, or stretches the front of a hip |
| `kneeling` | rests on one knee or both |
| `lunge` | one knee deeply bent, the other leg long |
| `meditation` | a seat to stay in with a straight spine |
| `prone` | lies on the front of the body |
| `resting` | a pose to rest in, besides the family restorative |
| `shoulder-opener` | takes the arms far up or behind the back |
| `side-bend` | bends the trunk to one side |
| `split` | the legs go apart to the front and to the back |
| `squat` | both knees deeply bent, on the feet |

<!-- /generated:tags -->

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

The fields of one entry of `aim`:

<!-- generated:aim-fields -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `azimuth` | number, -360 to 360 | `0` | Turn from where the root faces toward the figure's left; 180 = behind. |
| `elevation` | number, -90 to 90 | must be given | Rise from level, always given; 0 = level, 90 = straight up along the root, -90 = straight down. |
| `twist` | number, -360 to 360 | `0` | Turn about the bone, as in `joints`: positive = external rotation, on the trunk to the figure's left. |

<!-- /generated:aim-fields -->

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
| forearm pronation | `forearmL: { internalRotation: … }`: the table of joint ranges says where it is counted from |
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

The fields of the root, all optional:

<!-- generated:root-fields -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `position` | [number, -100 to 100; number, -100 to 100; number, -100 to 100] | `[0,0,0]` | [x, y, z] of the middle of the hips, in stature units. A grounded figure finds its height by itself. |
| `yaw` | number | `0` | Turn the whole figure in degrees; positive faces it toward its left. |
| `pitch` | number | `0` | Tip the whole figure forward in degrees; 90 = horizontal, face down. |
| `roll` | number | `0` | Cartwheel the whole figure in degrees; positive lifts its left side. |
| `scale` | number, 0.0001 to 10 | `1` | How many times as large as a figure of one stature. |

<!-- /generated:root-fields -->

## Bones you can angle

`L` is the figure's left, `R` its right. The last column is where the bone points in anatomical neutral.

<!-- generated:bones -->

| Bone | Hangs on | Length in body heights | Points at rest |
| --- | --- | --- | --- |
| `pelvis` | the root | 0.1 | up |
| `spine` | the end of `pelvis` | 0.09 | up |
| `thorax` | the end of `spine` | 0.08 | up |
| `neck` | the end of `thorax` | 0.06 | up |
| `head` | the end of `neck` | 0.13 | up |
| `clavicleL` | the end of `thorax` | 0.1 | left |
| `upperArmL` | the end of `clavicleL` | 0.165 | down |
| `forearmL` | the end of `upperArmL` | 0.145 | down |
| `handL` | the end of `forearmL` | 0.055 | down |
| `clavicleR` | the end of `thorax` | 0.1 | right |
| `upperArmR` | the end of `clavicleR` | 0.165 | down |
| `forearmR` | the end of `upperArmR` | 0.145 | down |
| `handR` | the end of `forearmR` | 0.055 | down |
| `hipL` | the start of `pelvis` | 0.085 | left |
| `thighL` | the end of `hipL` | 0.245 | down |
| `shinL` | the end of `thighL` | 0.245 | down |
| `footL` | the end of `shinL` | 0.09 | down 0.342, forward 0.94 |
| `hipR` | the start of `pelvis` | 0.085 | right |
| `thighR` | the end of `hipR` | 0.245 | down |
| `shinR` | the end of `thighR` | 0.245 | down |
| `footR` | the end of `shinR` | 0.09 | down 0.342, forward 0.94 |

<!-- /generated:bones -->

**The trunk is two bones.** `spine` is the lumbar segment and `thorax` is the ribcage
above it, and the difference is not decoration: with one bone from pelvis to chest, a
deep backbend has no thoracic arch to spend its curve on and spends it in the NECK
instead. Arch the thorax and the ribcage carries it, which is what a ribcage is for.
The lumbar spine flexes and extends freely and barely rotates; the thorax is the
opposite, because ribs. `lint` checks the neck against the thorax, not against the
lumbar spine below it.

A pose that says nothing about the thorax gets a thorax in line with the spine, which
is exactly the figure it would have drawn before - so nothing needs re-authoring.

Rotating a bone rotates everything below it. Feet rest pointing forward and a little down (see `footL` above); a **flat
standing foot wants an `aim` with that downward `elevation`**, as long as the root is not tipped, or a matching
dorsiflexion. The bone runs from the ankle down to the toe, so with `elevation: 0` the heel is in the floor.

In the styles with a body a hand has a palm and a thumb. At rest the palms face forward. A hand that
presses on the floor needs a `twist` of the forearm, or its palm faces up.

## Landmarks you can point at

Used by `contact`, `expect`, annotations and props. The places are those of the figure in anatomical neutral, in body
heights. The three that are the end of no bone are the start of the pelvis (`hipCenter`), the start of the neck
(`neckBase`) and the middle of the head (`headCenter`).

<!-- generated:landmarks -->

| Landmark | Is | x (left) | y (up) | z (forward) |
| --- | --- | --- | --- | --- |
| `hipCenter` |  | 0 | 0.521 | 0 |
| `waist` | the end of `pelvis` | 0 | 0.621 | 0 |
| `chest` | the end of `thorax` | 0 | 0.791 | 0 |
| `neckBase` |  | 0 | 0.791 | 0 |
| `headCenter` |  | 0 | 0.916 | 0 |
| `headTop` | the end of `head` | 0 | 0.981 | 0 |
| `shoulderL` | the end of `clavicleL` | 0.1 | 0.791 | 0 |
| `elbowL` | the end of `upperArmL` | 0.1 | 0.626 | 0 |
| `wristL` | the end of `forearmL` | 0.1 | 0.481 | 0 |
| `handTipL` | the end of `handL` | 0.1 | 0.426 | 0 |
| `shoulderR` | the end of `clavicleR` | -0.1 | 0.791 | 0 |
| `elbowR` | the end of `upperArmR` | -0.1 | 0.626 | 0 |
| `wristR` | the end of `forearmR` | -0.1 | 0.481 | 0 |
| `handTipR` | the end of `handR` | -0.1 | 0.426 | 0 |
| `hipJointL` | the end of `hipL` | 0.085 | 0.521 | 0 |
| `kneeL` | the end of `thighL` | 0.085 | 0.276 | 0 |
| `ankleL` | the end of `shinL` | 0.085 | 0.031 | 0 |
| `toeL` | the end of `footL` | 0.085 | 0 | 0.085 |
| `hipJointR` | the end of `hipR` | -0.085 | 0.521 | 0 |
| `kneeR` | the end of `thighR` | -0.085 | 0.276 | 0 |
| `ankleR` | the end of `shinR` | -0.085 | 0.031 | 0 |
| `toeR` | the end of `footR` | -0.085 | 0 | 0.085 |

<!-- /generated:landmarks -->

## The camera

The pose is 3D; a picture of it needs a viewpoint:

```yaml
camera: side                              # a preset
camera: { azimuth: 30, elevation: 15 }    # or any orbit angle
```

A camera given as angles has these fields:

<!-- generated:camera-fields -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `azimuth` | number, -360 to 360 | `0` |  |
| `elevation` | number, -90 to 90 | `0` |  |
| `roll` | number, -180 to 180 | `0` |  |

<!-- /generated:camera-fields -->

The presets, in degrees:

<!-- generated:cameras -->

| Camera | azimuth | elevation | roll |
| --- | --- | --- | --- |
| `front` | 0 | 0 | 0 |
| `back` | 180 | 0 | 0 |
| `left` | 84 | 0 | 0 |
| `right` | -84 | 0 | 0 |
| `side` | -84 | 0 | 0 |
| `three-quarter` | -45 | 10 | 0 |
| `top` | 0 | 90 | 0 |
| `bottom` | 0 | -90 | 0 |

<!-- /generated:cameras -->

The side views (`left`, `right`, `side`) are cheated **a few degrees off square** (see their `azimuth`), the way an
aircraft three-view is drawn: a dead-on profile hides the far arm and the far leg
exactly behind the near ones and loses half the body. An exact profile is one number
away - `camera: { azimuth: -90 }`.

This is only the pose's **default**. `--camera` on the CLI overrides it, and every camera
shows the same body: `asanakit render pose --camera back` needs nothing re-authored.
Camera azimuth 0 looks at the figure's front; positive azimuth walks toward the figure's
left; `side` is the classic profile with the figure facing picture-right.

### The camera of a bundled pose

A teacher has to know the asana from its small default picture. One rule for all of them:

1. **A figure drawn from the side is seen from its right, so it faces picture-right.** Every pose shows its right side, so the
   black limbs are then the near ones and the grey ones the far ones. A figure lying on its back has its head on the left. For
   most poses this is `side`; a figure that stands on its head with `yaw: 180` needs `left` for the same view.
2. **A figure that opens to the side is seen from where its chest looks**: the triangle, the side angle and the second warrior from
   the front, the side plank from `left`. There the right leg or the head points to picture-left, because the chest comes first.
3. **A pose that is folded on the floor is seen from 30 degrees above**: a fold over a straight leg from `azimuth: -60`, all of
   them from the same place, so that a row of a sheet reads as one series. When a leg in half lotus would hide behind the raised
   one, `-30`. With a bind behind the back, as in yoga-mudra, `-120`: only from there one sees it. A seat with crossed legs and a fold between wide legs from `azimuth: 0`.
4. **A lying pose whose limbs spread on the floor is seen from above with the head at the top**: `top` on the back,
   `{ azimuth: 180, elevation: 90 }` on the front.
5. When two views fit, take the one that shows more of the length of the limbs named in `expect`, and look at both.

Why picture-right: the photo chart of the Ashtanga Yoga Centre of Toronto (AYCT in `docs/library/references.md`) has its sun
salutations, its seated folds and twists and its boat that way, the lying ones with the head on the left, and the seated folds
from one place, a little before the figure and above it. Its triangles and side angles lead to the left with the chest to the
viewer. Three of its pictures differ from the rule and face left: Parsvottanasana, the first warrior of the standing part and the
half headstand.

Two sides of an asana on a sheet are always a mirrored pair: `R` faces picture-right and `L` picture-left, or the other way round
in a pose that opens to the side. `tests/library/cameras.test.ts` measures these rules on the solved figures. One pose is seen
from its left although its chest does not open that way: in eka-pada-rajakapotasana the front shin lies across to the left, and
only from there both legs show their length.

## The side a pose shows

```yaml
shows: right       # or left: which side of the asana this figure is
```

Every bundled pose shows its right side. What "right" means for each asana is written in "Which side is right" in
`docs/library/references.md`.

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
  - { touch: [ankleL, hipJointR], within: 0.14 }   # close to each other
  - { apart: [ankleL, ankleR], atLeast: 0.6 }      # a stance
  - { onFloor: kneeL }
  - { offFloor: hipCenter, atLeast: 0.15 }
  - { level: [hipCenter, chest] }                  # equally high
  - { stacked: [kneeL, ankleL] }                   # the first above the second
  - { straight: kneeR }                            # a knee or elbow
  - { bent: kneeL, atLeast: 80 }
  - { twist: 30 }                                  # chest against hips
  - { faces: up }                                  # up: on the back, down: on the front
```

The list shows every relation once; no real pose keeps all of them. One entry is one relation. `within` and `atLeast`
replace its usual limit:

<!-- generated:relations -->

| Relation | Takes | Limit | Usual limit | Counted in | Meaning |
| --- | --- | --- | --- | --- | --- |
| `touch` | [a landmark, a landmark] | `within` | 0.05 | body heights | Two landmarks that are at most `within` apart. |
| `apart` | [a landmark, a landmark] | `atLeast` | must be given | body heights | Two landmarks that are at least `atLeast` apart, which must be given. |
| `onFloor` | a landmark | `within` | 0.035 | body heights | A landmark at most `within` away from the floor. |
| `offFloor` | a landmark | `atLeast` | 0.05 | body heights | A landmark at least `atLeast` above the floor. |
| `level` | [a landmark, a landmark] | `within` | 0.03 | body heights | Two landmarks whose heights differ by at most `within`. |
| `stacked` | [a landmark, a landmark] | `within` | 0.05 | body heights | The first landmark is above the second, and seen from above they are at most `within` apart. |
| `straight` | one of `kneeL`, `kneeR`, `elbowL`, `elbowR` | `within` | 10 | degrees | A knee or elbow bent by at most `within` degrees. |
| `bent` | one of `kneeL`, `kneeR`, `elbowL`, `elbowR` | `atLeast` | 30 | degrees | A knee or elbow bent by at least `atLeast` degrees. |
| `twist` | number, -180 to 180 |  |  |  | The shoulders are turned against the hips by at least so many degrees; positive to the figure's left. |
| `faces` | one of `up`, `down` |  |  |  | Where the front of the trunk looks: up when lying on the back, down when lying on the front. |

<!-- /generated:relations -->

A length of 0.05 body heights is about 8 cm on a person. Claims never move the figure. Write them from the reference,
not from the figure you have drawn, or they only repeat its mistakes. Take the few that define the asana: three good
ones are better than ten. In a pose without `shows` both sides are equal, so a claim about the left one is enough.
Section 8 of `docs/spec/format-v3.md` defines each relation exactly.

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
  status: reviewed                           # the words are listed under "Words and lists"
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

A bundled pose is written as a variation when three things hold: a teacher calls it a form of the other one (a stage A, B or C, or
the same stance with other arms), whole limbs of it are the same to the degree, so that a correction of the base reaches it, and
the file gets clearly shorter. A posture with a name of its own that only looks alike stays whole. `tests/library/variations.test.ts`
has the list. Never change a figure to make a pair fit.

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

Every joint has a range (`packages/engine/src/anatomy/rom.ts`), in degrees from anatomical neutral. A movement that
is not listed is one the joint does not have, such as a knee moved sideways, and lint fails on it.

<!-- generated:ranges -->

| Joint | Key | From | To | Positive is | Negative is | Where zero is |
| --- | --- | --- | --- | --- | --- | --- |
| `pelvis` | `flex` | -30 | 30 | Anterior tilt | Posterior tilt |  |
| `pelvis` | `abduct` | -20 | 20 | Left lateral flexion | Right lateral flexion |  |
| `pelvis` | `twist` | -30 | 30 | Left axial rotation | Right axial rotation |  |
| `spine` | `flex` | -30 | 60 | Flexion | Extension |  |
| `spine` | `abduct` | -25 | 25 | Left lateral flexion | Right lateral flexion |  |
| `spine` | `twist` | -10 | 10 | Left axial rotation | Right axial rotation |  |
| `thorax` | `flex` | -35 | 35 | Flexion | Extension |  |
| `thorax` | `abduct` | -25 | 25 | Left lateral flexion | Right lateral flexion |  |
| `thorax` | `twist` | -35 | 35 | Left axial rotation | Right axial rotation |  |
| `neck` | `flex` | -50 | 50 | Flexion | Extension |  |
| `neck` | `abduct` | -45 | 45 | Left lateral flexion | Right lateral flexion |  |
| `neck` | `twist` | -50 | 50 | Left axial rotation | Right axial rotation |  |
| `head` | `flex` | -35 | 20 | Flexion | Extension |  |
| `head` | `abduct` | -10 | 10 | Left lateral flexion | Right lateral flexion |  |
| `head` | `twist` | -40 | 40 | Left axial rotation | Right axial rotation |  |
| `clavicleL`, `clavicleR` | `flex` | -20 | 20 | Protraction | Retraction |  |
| `clavicleL`, `clavicleR` | `abduct` | -15 | 30 | Elevation | Depression |  |
| `clavicleL`, `clavicleR` | `twist` | -40 | 10 | Anterior rotation | Posterior rotation |  |
| `upperArmL`, `upperArmR` | `flex` | -80 | 180 | Flexion | Extension |  |
| `upperArmL`, `upperArmR` | `abduct` | -40 | 180 | Abduction | Adduction |  |
| `upperArmL`, `upperArmR` | `twist` | -90 | 90 | External rotation | Internal rotation |  |
| `forearmL`, `forearmR` | `flex` | -8 | 155 | Flexion | Extension |  |
| `forearmL`, `forearmR` | `twist` | -170 | 0 | Supination | Pronation | Counted from the palm facing forward: 90° is thumb forward, 170° is full pronation. |
| `handL`, `handR` | `flex` | -90 | 80 | Flexion | Extension |  |
| `handL`, `handR` | `abduct` | -30 | 20 | Radial deviation | Ulnar deviation |  |
| `handL`, `handR` | `twist` | -20 | 20 | Supination | Pronation |  |
| `hipL`, `hipR` | `flex` | -20 | 20 | Protraction | Retraction |  |
| `hipL`, `hipR` | `abduct` | -20 | 20 | Elevation | Depression |  |
| `hipL`, `hipR` | `twist` | -6 | 6 | Anterior rotation | Posterior rotation |  |
| `thighL`, `thighR` | `flex` | -50 | 145 | Flexion | Extension |  |
| `thighL`, `thighR` | `abduct` | -30 | 90 | Abduction | Adduction |  |
| `thighL`, `thighR` | `twist` | -65 | 75 | External rotation | Internal rotation |  |
| `shinL`, `shinR` | `flex` | -8 | 160 | Flexion | Extension |  |
| `shinL`, `shinR` | `twist` | -30 | 45 | External rotation | Internal rotation |  |
| `footL`, `footR` | `flex` | -85 | 55 | Dorsiflexion | Plantarflexion |  |
| `footL`, `footR` | `abduct` | -30 | 20 | Abduction | Adduction |  |
| `footL`, `footR` | `twist` | -35 | 15 | Eversion | Inversion |  |

An angle under `joints` that is outside its range is a warning, and more than 10 degrees outside an error. Turning out a thigh whose knee is folded, as in Lotus, stays a warning up to 115 degrees.

<!-- /generated:ranges -->

**Lint measures aimed bones too.** It takes the angles of their joints from the solved figure and compares them with the same
ranges, with a little slack, because directions are written in whole degrees. What it finds is as severe as it is under `joints`: a warning outside the range, an
error more than 10 degrees outside. A trace of a degree or less, in a movement the joint does not have, is rounding and no finding. Five things to know when
you read such a finding:

- A `twist` you wrote counts. Without it, or with `twist: 0`, which is the same, an arm or a leg may be turned about itself as it likes, and lint turns the
  whole limb to where a body comes nearest to it. What it still reports is wrong however the bones are turned, so change a direction.
- It names the joint where the least is missing. When a thigh points forward and its shin straight out to the side,
  that is the hip, which would have to turn by 90 degrees, and not the knee.
- In the trunk every turn counts, written or not, because the shoulders and the hips show it. The pelvis is not measured: it
  has no bone to turn against. Neck and head are measured together, against the chest.
- A thigh or an upper arm that points almost straight out to the side (within 10 degrees) has no clear border between flexion
  and twist. Lint shares the turn between the two as it suits the joint.
- A folded leg, as in Lotus, turns out further than a hip can, because the knee and the ankle of a body give a part and the knee of
  the figure gives none. Lint says so, and it stays a warning. For any other pose take the turn back.

Then **look at it - from more than one angle**. Lint proves the pose is physically
possible; only your eye proves it is the right posture. Iterate until both agree.

In this repository a changed bundled pose needs two more commands in the same commit: `npm run golden:update` stores its new
pictures and skeleton, and `npm run revisions:update` keeps its new version beside the published ones, so that a sheet that
was made with an earlier version still finds its drawing. Run the second one again after a rebase.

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
a library, as in `packages/library/poses/sheets`, name its poses without a hash, because both are published together.

`asanakit sheet --spec monday.sheet.yaml -o monday.html` makes the paper pages. `--paper`, `--style` and `--columns` change them for one
print and leave the file as it is.

You need not guess how many figures go in a row. `columns: { pages: 1 }` finds the number with which the sheet fits on one page
and the figures are largest; `--pages 1` does the same for one print and leaves the file alone. A sheet that is too long for it gets
as few pages as it can have, and asanakit tells you how many.

Your words are printed in full. They break into lines, and a row of figures gets as high as its longest words need. The settings under `print`:

<!-- generated:print-settings -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `paper` | one of `a4`, `letter` | `"a4"` |  |
| `orientation` | one of `portrait`, `landscape` | `"portrait"` |  |
| `columns` | whole number, 1 to 8 or a map of `pages` | `4` | Figures in a row: a number, or as many as it takes to keep to a number of pages. |
| `style` | one of `stick`, `blueprint`, `outline`, `solid`, `anatomy` | `"stick"` |  |
| `show` | a map of `sanskrit`, `breath`, `numbers`, `cues`, `notes`, `count`, `side` | `{}` |  |

<!-- /generated:print-settings -->

What a step prints is chosen in `print.show`, with one switch for each thing:

<!-- generated:print-switches -->

```yaml
print:
  show:
    sanskrit: true   # The Sanskrit name below the name.
    breath: true     # The sign for the breath of a step.
    numbers: true    # The number of a step.
    cues: false      # The cues of the pose.
    notes: true      # The note of a step.
    count: true      # How long a step is held: its breaths, when there are more than one, or its time.
    side: true       # The side of a step.
```

<!-- /generated:print-switches -->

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

## Reference

`asanakit vocab` prints every word the format has a list for, and `asanakit schema` the JSON Schema of the format.

### Words and lists

<!-- generated:words -->

| Where | Words |
| --- | --- |
| `kind` of a document | `pose`, `sheet`, `collection`, `backup` |
| an entry of `joints` | `flex`, `extend`, `abduct`, `adduct`, `twist`, `externalRotation`, `internalRotation` |
| `breath` | `inhale`, `exhale`, `hold`, `free` |
| `shows` of a pose, `startSide` of a sheet | `left`, `right` |
| `side` of a step | `left`, `right`, `both`, `none` |
| `orientation` of the paper | `portrait`, `landscape` |
| `status` of a `review` | `draft`, `reviewed` |
| `family` of a pose, recommended; any text is allowed | `standing`, `forward-fold`, `seated`, `twist`, `backbend`, `core`, `arm-support`, `arm-balance`, `inversion`, `supine`, `restorative`, `transition` |

<!-- /generated:words -->

### Gazes

<!-- generated:drishtis -->

| `drishti` | The eyes look |
| --- | --- |
| `nasagra` | tip of the nose |
| `bhrumadhya` | between the eyebrows |
| `nabhi` | navel |
| `angustha-madhya` | thumbs |
| `hastagra` | hand |
| `padayoragra` | toes |
| `parsva` | far to the side |
| `urdhva` | up |

<!-- /generated:drishtis -->

### Styles

<!-- generated:styles -->

| Style | Name | Default |
| --- | --- | --- |
| `stick` | Hand-drawn | yes |
| `blueprint` | Ruled |  |
| `outline` | Outline |  |
| `solid` | Solid |  |
| `anatomy` | Anatomy |  |

<!-- /generated:styles -->

### Paper

<!-- generated:papers -->

| `paper` | Width in mm | Height in mm |
| --- | --- | --- |
| `a4` | 210 | 297 |
| `letter` | 215.9 | 279.4 |

<!-- /generated:papers -->

### Muscles

For `muscles.engaged` and `muscles.stretched`. A list has no sides. So a muscle stands in both only when the two halves of the
body do different things with it: in a twist one side of the waist turns the trunk and the other gets longer, in the third warrior
the hamstrings lift one leg and are stretched in the other. Otherwise choose the one a teacher would name.
`tests/library/names-and-tags.test.ts` has the reason for each bundled pose that has a muscle twice.

<!-- generated:muscles -->

| Muscle | Name | Latin | Region |
| --- | --- | --- | --- |
| `deltoid` | Deltoid | musculus deltoideus | upper |
| `rotatorCuff` | Rotator cuff | musculi supraspinatus, infraspinatus, teres minor et subscapularis | upper |
| `biceps` | Biceps | musculus biceps brachii | upper |
| `triceps` | Triceps | musculus triceps brachii | upper |
| `forearmFlexors` | Forearm flexors | flexores antebrachii | upper |
| `pectoralis` | Chest | musculus pectoralis major | upper |
| `latissimus` | Lats | musculus latissimus dorsi | upper |
| `trapezius` | Trapezius | musculus trapezius | upper |
| `serratus` | Serratus | musculus serratus anterior | upper |
| `erectorSpinae` | Spinal erectors | musculus erector spinae | core |
| `rectusAbdominis` | Abdominals | musculus rectus abdominis | core |
| `obliques` | Obliques | musculi obliqui abdominis | core |
| `gluteus` | Glutes | musculus gluteus maximus | lower |
| `hipFlexors` | Hip flexors | musculus iliopsoas | lower |
| `quadriceps` | Quadriceps | musculus quadriceps femoris | lower |
| `hamstrings` | Hamstrings | musculi ischiocrurales | lower |
| `adductors` | Adductors | musculi adductores | lower |
| `gastrocnemius` | Calves | musculus gastrocnemius | lower |
| `tibialisAnterior` | Front of shin | musculus tibialis anterior | lower |

<!-- /generated:muscles -->

### Props

<!-- generated:props -->

| Type | Field | Takes | Default | Meaning |
| --- | --- | --- | --- | --- |
| `ground` | `y` | number | `0` |  |
| `ground` | `width` | number, at least 0.0001 | `1.6` | Across the round piece of floor that is shown. It always reaches beyond the figure. |
| `mat` | `at` | [number, number] | `[0,0]` | [x, z] position of the mat centre in the room. Floor furniture: it never follows the body. |
| `mat` | `y` | number | `0` |  |
| `mat` | `width` | number, at least 0.0001 | `0.38` | Across the practice direction, in stature units. |
| `mat` | `length` | number, at least 0.0001 | `1.35` | Along the practice direction. |
| `mat` | `thickness` | number, at least 0.0001 | `0.006` | A real mat is about a centimetre thick. |
| `mat` | `yaw` | number | `0` | Turn the mat; 90 lays its length along the figure's left-right axis. |
| `block` | `at` | a landmark | must be given | What it bears: this is on its upper face. The block never sinks into the floor. |
| `block` | `rotation` | number | `0` |  |
| `block` | `width` | number, at least 0.0001 | `0.22` |  |
| `block` | `height` | number, at least 0.0001 | `0.12` |  |
| `strap` | `from` | a landmark | must be given |  |
| `strap` | `to` | a landmark | must be given |  |
| `strap` | `sag` | number | `0.02` |  |
| `wall` | `at` | [number, number] | `[0,-0.9]` | [x, z] world position of a point on the floor that it goes through. |
| `wall` | `yaw` | number | `0` | Where its face looks: 0 is the way the practice faces, 90 is +x. |
| `bolster` | `at` | [number, number] | `[0,0]` | [x, z] world position of its middle. |
| `bolster` | `y` | number, at least 0 | `0` | Height of its underside: 0 is the floor, more when it lies on something. |
| `bolster` | `yaw` | number | `0` | Turn it about the vertical; at 0 it looks the way the practice faces. |
| `bolster` | `length` | number, at least 0.0001 | `0.4` | Along the practice direction. |
| `bolster` | `diameter` | number, at least 0.0001 | `0.13` |  |
| `chair` | `at` | [number, number] | `[0,0]` | [x, z] world position of its middle. |
| `chair` | `y` | number, at least 0 | `0` | Height of its underside: 0 is the floor, more when it lies on something. |
| `chair` | `yaw` | number | `0` | Turn it about the vertical; at 0 it looks the way the practice faces. |
| `chair` | `width` | number, at least 0.0001 | `0.28` |  |
| `chair` | `depth` | number, at least 0.0001 | `0.28` | From the back to the front edge of the seat. |
| `chair` | `seatHeight` | number, at least 0.0001 | `0.25` | From the feet of the chair to the top of its seat. |
| `chair` | `backHeight` | number, at least 0.0001 | `0.21` | How far the back rises above the seat. |
| `blanket` | `at` | [number, number] | `[0,0]` | [x, z] world position of its middle. |
| `blanket` | `y` | number, at least 0 | `0` | Height of its underside: 0 is the floor, more when it lies on something. |
| `blanket` | `yaw` | number | `0` | Turn it about the vertical; at 0 it looks the way the practice faces. |
| `blanket` | `width` | number, at least 0.0001 | `0.45` | Across the practice direction, folded. |
| `blanket` | `length` | number, at least 0.0001 | `0.3` | Along the practice direction, folded. |
| `blanket` | `thickness` | number, at least 0.0001 | `0.02` | Of all layers together. |

<!-- /generated:props -->

- `bolster`, `chair` and `blanket` stand on the floor at `at` and are turned by `yaw`, like the mat. Their defaults are
  the measures of real ones: `{ type: chair }` is a whole chair.
- `y` lifts one onto something else: a blanket whose `y` is the `seatHeight` of a chair lies on its seat.
- A prop never moves the figure. Bend the joints until the body touches it, and look from the side; the table gives the
  height of a seat, the diameter of a bolster and the thickness of a blanket.
- A `wall` goes through the point `at`, and `yaw` says where its face looks: `{ type: wall, at: [0, -0.2] }` is behind
  the back of a figure that faces the front. A picture shows as much of it as the figure needs.
- A `block` bears its landmark, `{ type: block, at: handTipL }` a hand. Bring the hand to the `height` of the block:
  under a lower hand the block stands on the floor and the hand is inside it.
- A `strap` hangs from one landmark to another. `ground` is a round piece of the floor: a line from eye level, a circle
  from above.
- At `yaw: 0` a bolster lies lengthwise under the spine, at `yaw: 90` across it. A chair looks the way the practice faces.

### Annotations

<!-- generated:annotations -->

| Type | Field | Takes | Default | Meaning |
| --- | --- | --- | --- | --- |
| `angle` | `at` | a landmark | must be given |  |
| `angle` | `from` | a landmark | must be given |  |
| `angle` | `to` | a landmark | must be given |  |
| `angle` | `radius` | number, at least 0.0001 | `0.06` |  |
| `angle` | `label` | text | none |  |
| `angle` | `color` | text | none |  |
| `line` | `from` | a landmark | must be given |  |
| `line` | `to` | a landmark | must be given |  |
| `line` | `dashed` | true or false | `true` |  |
| `line` | `extend` | number, at least 0 | `0` | Extend the line past both ends, in stature units. |
| `line` | `label` | text | none |  |
| `line` | `color` | text | none |  |
| `plumb` | `at` | a landmark | must be given |  |
| `plumb` | `dashed` | true or false | `true` |  |
| `plumb` | `label` | text | none |  |
| `plumb` | `color` | text | none |  |
| `arrow` | `from` | a landmark | must be given |  |
| `arrow` | `to` | a landmark | must be given |  |
| `arrow` | `curve` | number | `0` | Bow the arrow sideways; negative curves the other way. |
| `arrow` | `label` | text | none |  |
| `arrow` | `color` | text | none |  |
| `label` | `at` | a landmark | must be given |  |
| `label` | `text` | text | must be given |  |
| `label` | `offset` | [number, number] | `[0.08,0.04]` |  |
| `label` | `label` | text | none |  |
| `label` | `color` | text | none |  |
| `point` | `at` | a landmark | must be given |  |
| `point` | `label` | text | none |  |
| `point` | `color` | text | none |  |

<!-- /generated:annotations -->
