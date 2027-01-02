# asanakit format 4

This document defines the files of asanakit: a pose, a sheet, a collection, and a file that holds several of
them. It is complete: a second implementation can be written from it, and the schemas have no field that is not here.

"Must" marks a rule. A document that breaks a rule about its content is invalid, and a reader must refuse it as
a whole. Two implementations must agree on every coordinate of every landmark within 0.000001 at scale 1.

What asanakit guarantees for these files, also when a new version of the format comes, is in [PROMISE.md](PROMISE.md).

Every field stands in a table under a heading that gives its path. "Required" means that a document without the
field is invalid. "-" in the column Default means that the field may be missing and nothing is filled in.

## 1. Files

- A document is YAML 1.2 with the core schema, in UTF-8. JSON is a part of YAML, so a JSON file is valid too.
- A document must not use anchors, aliases, explicit tags or merge keys, nor declare another YAML version.
- A text must not hold a lone surrogate, one half of a character that an escape such as `"\ud800"` can make.
- A field of the type text holds only characters that XML 1.0 knows (production 2, https://www.w3.org/TR/xml/#charsets), because a
  picture is SVG and no escape can say the others there. So U+0000 to U+0008, U+000B, U+000C, U+000E to U+001F, U+FFFE and U+FFFF are an
  error. Tab, line feed and carriage return are allowed. The rule does not hold for `x-` keys and their values, which are never drawn.
- A key is a word, not a list or a map. A key must not occur twice in one map; keys are compared as text, so `1` and
  `"1"` are the same key. The key `__proto__` is not allowed. `<<` without quotes is a merge key, in quotes a word.
- A date is a string `YYYY-MM-DD`.
- A number must be finite. An "integer" has no fraction.
- A reader must round every number to 6 decimals, as step 4 of section 12 says, before it solves, draws or hashes anything. So a figure
  is the same before and after its file was written again. The limits of a field hold for the number as it is written. The numbers in the value
  of an `x-` key stay as they are.
- An unknown key is an error. A key that starts with `x-` is allowed in every map, also in a map from bone to value,
  where it is no bone. A reader must ignore it, and a program that writes the document again must keep it in its map
  with its value unchanged. Mirroring changes neither the key nor anything in its value.
- `asanakit` must be the number 4. A reader must check it before everything else and refuse any other value with
  one error that names the version it found and the version it reads.
- `kind` says what the document is. A reader must refuse a document without it.
- Comments are not part of the content.

| File name | Content |
|---|---|
| `name.pose.yaml` | one pose |
| `name.sheet.yaml` | one sheet |
| `name.asanakit.yaml` | several documents, section 13 |

The file name has no meaning. `asanakit` and `kind` decide.

## 2. Space and units

- Right-handed axes: `x` to the figure's left, `y` up, `z` to where the figure faces. The floor is `y = 0`.
- The unit of length is one stature: the body height of the figure at `scale` 1. Angles are degrees.
- `Rot(k, q)` is the right-handed rotation by `q` degrees about the unit vector `k`:
  `Rot(k, q) v = v cos q + (k x v) sin q + k (k . v)(1 - cos q)`.
- `A B` is the rotation that does `B` first and then `A`.

## 3. The body

The rig is part of the format. A pose file only makes sense with these bones, lengths, directions and axes.

At rest the figure stands with the arms down and the palms forward. Every bone has a rest direction `d` and three
axes, all given in this rest position. The axis of `flex`, `abduct` and `twist` carries the sign of the movement.

| Bone | Hangs on | Starts at its | Length | `d` | flex axis | abduct axis | twist axis |
|---|---|---|---|---|---|---|---|
| pelvis | the root | - | 0.1 | [0, 1, 0] | [1, 0, 0] | [0, 0, -1] | [0, 1, 0] |
| spine | pelvis | end | 0.09 | [0, 1, 0] | [1, 0, 0] | [0, 0, -1] | [0, 1, 0] |
| thorax | spine | end | 0.08 | [0, 1, 0] | [1, 0, 0] | [0, 0, -1] | [0, 1, 0] |
| neck | thorax | end | 0.06 | [0, 1, 0] | [1, 0, 0] | [0, 0, -1] | [0, 1, 0] |
| head | neck | end | 0.13 | [0, 1, 0] | [1, 0, 0] | [0, 0, -1] | [0, 1, 0] |
| clavicleL | thorax | end | 0.1 | [1, 0, 0] | [0, -1, 0] | [0, 0, 1] | [1, 0, 0] |
| upperArmL | clavicleL | end | 0.165 | [0, -1, 0] | [-1, 0, 0] | [0, 0, 1] | [0, 1, 0] |
| forearmL | upperArmL | end | 0.145 | [0, -1, 0] | [-1, 0, 0] | [0, 0, 1] | [0, 1, 0] |
| handL | forearmL | end | 0.055 | [0, -1, 0] | [-1, 0, 0] | [0, 0, 1] | [0, 1, 0] |
| hipL | pelvis | start | 0.0615 | [1, 0, 0] | [0, -1, 0] | [0, 0, 1] | [1, 0, 0] |
| thighL | hipL | end | 0.245 | [0, -1, 0] | [-1, 0, 0] | [0, 0, 1] | [0, 1, 0] |
| shinL | thighL | end | 0.245 | [0, -1, 0] | [1, 0, 0] | [0, 0, 1] | [0, 1, 0] |
| footL | shinL | end | 0.09 | f | [-1, 0, 0] | [0, 1, 0] | [0, 0, 1] |

`f = [0, -sin 20, cos 20]`: a foot at rest points forward and 20 degrees down. In `joints` it twists about the
length of its sole, which is level at rest. So the three axes of every bone are at right angles to each other, and
joint angles can say every rotation.

The right side has the same bones with `R` at the end of the name: clavicleR, upperArmR, forearmR, handR, hipR,
thighR, shinR, footR. Parent, end and length are the same. `d` has its `x` negated. An axis keeps its `x` and has
`y` and `z` negated. So the same joint value means the same movement on both sides.

Landmarks are points of the solved figure. A pose names them; nothing else of the body can be named.

| Landmark | Where |
|---|---|
| hipCenter | start of pelvis |
| waist | end of pelvis |
| chest | end of thorax |
| neckBase | start of neck |
| headCenter | middle of head |
| headTop | end of head |
| shoulderL, shoulderR | end of clavicle |
| elbowL, elbowR | end of upperArm |
| wristL, wristR | end of forearm |
| handTipL, handTipR | end of hand |
| hipJointL, hipJointR | end of hip |
| kneeL, kneeR | end of thigh |
| ankleL, ankleR | end of shin |
| toeL, toeR | end of foot |

Fixed by the format: everything in the two tables. Only drawing, and free to change: how thick a limb is, the size
and shape of the head, where heel, thumb and little finger sit, and every line and colour.

## 4. Solving a figure

A figure is solved in this order. `scale` and `position` are `figure.root.scale` and `figure.root.position`.

1. The rotation of the root is `R = Rot(y, yaw) Rot(x, pitch) Rot(z, roll)`: roll first, then pitch, then yaw.
2. For every bone, parents first, the orientation `A` is
   - `P J` for a bone that is not in `aim`. `P` is the orientation of the parent, and `R` for the pelvis. `J` is
     the joint rotation of 4.1, and no rotation when the bone is not in `joints` either.
   - `R D` for a bone in `aim`. `D` is the aimed rotation of 4.2. The parent has no influence on it.
3. The pelvis starts at `position`. Every other bone starts at the start or the end of its parent, as the table of
   section 3 says. A bone ends at `start + A d * length * scale`.
4. When `figure.grounded` is true, the whole figure is moved along `y` so that the lowest of all starts and ends of
   the 21 bones is at `y = 0`. Nothing moves along `x` or `z`. The thickness of the body does not count here; it does for the claims of section 8.

### 4.1 Joints

`J = Rot(flex axis, flex) Rot(abduct axis, abduct) Rot(twist axis, twist)`: twist first, then abduct, then flex.
The axes are those of the table, seen from the parent.

Example, not grounded, everything else at rest: `upperArmL: { flex: 30, abduct: 40, twist: 50 }` and
`forearmL: 90`.

| Landmark | x | y | z |
|---|---|---|---|
| shoulderL | 0.100000 | 0.270000 | 0.000000 |
| elbowL | 0.206060 | 0.160537 | 0.063199 |
| wristL | 0.291149 | 0.268972 | 0.108217 |
| handTipL | 0.323425 | 0.310102 | 0.125292 |

### 4.2 Aimed bones

The direction of an aimed bone, in the frame of the root, is
`t = [sin(azimuth) cos(elevation), sin(elevation), cos(azimuth) cos(elevation)]`.

The direction does not say how the bone is turned about its own length. The **side mark** does. It is a direction
`s` fixed in the bone, at right angles to `d`. Each group of bones has one, and a tilt `w`:

| Bones | `s` | `w` | Singular directions (azimuth, elevation) |
|---|---|---|---|
| pelvis, spine, thorax, neck, head | [1, 0, 0] | [0, -1, 0] | (90, -30) and (-90, -30) |
| upperArm, forearm, hand, thigh, shin, foot, both sides | [1, 0, 0] | [0, 0, -1] | (120, 0) and (-120, 0) |
| clavicleL, hipL | [0, 1, 0] | [-1, 0, 0] | (-90, 60) and (-90, -60) |
| clavicleR, hipR | [0, 1, 0] | [1, 0, 0] | (90, 60) and (90, -60) |

The side mark of the bone aimed at `t` points to the unit vector `h`:

1. `p = t . s`
2. `a = s + (2/3) p w`
3. `h' = a - (a . t) t`. If `h'` is shorter than 0.000000001, use `a = p w` and compute `h'` again.
4. `h = h' / |h'|`

The rotation that carries `d` to `t` and `s` to `h` is

`F v = (v . d) t + (v . s) h + (v . (d x s)) (t x h)`

and the aimed rotation is `D = F Rot(k, twist)`. `k` is `d`, or `-d` where the twist axis of the
bone points the other way, so that `twist` never changes where a bone points and has the same sign as in `joints`. For a
foot that is `f` on the left and `-f` on the right. Positive is external rotation, on a foot eversion, and for the bones of the trunk a turn to the figure's left.

What follows from the formula:

- It is exact in every direction. At the rest direction `F` is no rotation at all.
- A limb or trunk bone aimed straight forward, back, up, down or anywhere between (azimuth 0 or 180) is turned
  by pure flexion, all the way round, without a jump.
- Straight up and straight down are ordinary directions. They have no azimuth, so the azimuth must be 0 there.
- No rule can give a roll to every direction without a break. This one breaks at the two singular directions of
  the table: 30 degrees behind the side for a limb, 30 degrees below the side for the trunk. Close to them the roll
  changes fast, and at them step 3 decides. An author who aims there must say with `twist` how the bone lies.
- The left and the right side are exact mirror images.

Example, not grounded: `aim: { upperArmL: { azimuth: 30, elevation: -20, twist: 10 } }` and
`joints: { forearmL: 90 }`.

| Value | x | y | z |
|---|---|---|---|
| `t` | 0.469846 | -0.342020 | 0.813798 |
| `a` | 1.000000 | 0.000000 | -0.313231 |
| `h` | 0.876546 | 0.071677 | -0.475950 |
| elbowL | 0.177525 | 0.213567 | 0.134277 |
| wristL | 0.214511 | 0.349166 | 0.169912 |
| handTipL | 0.228540 | 0.400600 | 0.183429 |
| wristL with `twist: 0` | 0.192671 | 0.349425 | 0.182630 |
| wristL with `root: { yaw: 90 }` | 0.169912 | 0.349166 | -0.214511 |

`a . t` is 0.214940. The last line shows that an aimed bone turns with the root: `[x, y, z]` became `[z, y, -x]`.

### 4.3 Grounding

Example: `root: { pitch: 90, position: [0, 0.3, 0.2] }`, thighL, thighR, shinL and shinR each `90` in `joints`. The
figure is on its knees with a level trunk and the arms along the body. Its lowest point is the toe at -0.029572.

| Landmark | with `grounded: false` | with `grounded: true` |
|---|---|---|
| hipCenter | [0.000000, 0.300000, 0.200000] | [0.000000, 0.329572, 0.200000] |
| headTop | [0.000000, 0.300000, 0.660000] | [0.000000, 0.329572, 0.660000] |
| kneeL | [0.061500, 0.055000, 0.200000] | [0.061500, 0.084572, 0.200000] |
| toeL | [0.061500, -0.029572, -0.075782] | [0.061500, 0.000000, -0.075782] |

## 5. Mirroring

Mirroring makes the other side of a pose. It changes the document, and there is no flag for it in the format. The
solved figure of the mirrored document is the mirror image: left and right names swapped, `x` negated.
Mirroring twice gives the first document again. Only a whole pose has another side: a pose with `extends` must be resolved
first, section 9, because its base would stay as it is.

| Part | Change |
|---|---|
| bone and landmark names, everywhere | `L` and `R` at the end swap |
| `joints` of a limb or girdle bone | value unchanged |
| `joints` of pelvis, spine, thorax, neck, head | abduct and twist negated, flex unchanged |
| `aim` | azimuth negated, elevation unchanged; twist negated for pelvis, spine, thorax, neck and head only |
| `root` | yaw, roll and the `x` of position negated |
| `shows` | left and right swap |
| `expect` | the degrees of `twist` negated |
| `muscles` | `L` and `R` at the end of an entry swap |
| `annotations` | curve and the first number of offset negated |
| `camera` | azimuth and roll negated; an azimuth or roll that is a multiple of 180 stays. The names have a table of their own |
| `props` | yaw, rotation and the `x` of `at` negated; a yaw or rotation that is a multiple of 180 stays, because it is the same turn |

A default counts as if it were written. So a `label` without `offset` gets the offset `[-0.08, 0.04]`, because the other
side of the default is not the default. No text changes.

Everything else stays.

The camera goes with the figure, so the picture is the mirror image and shows the same of the asana: what was near is near.
A camera given by its name becomes:

| Name | On the other side |
|---|---|
| front, back, top, bottom | the same name |
| left | right |
| right | left |
| side | `{ azimuth: 84, elevation: 0, roll: 0 }` |
| three-quarter | `{ azimuth: 45, elevation: 10, roll: 0 }` |

The last two rows hold both ways: a camera with exactly these angles becomes `side` or `three-quarter`, unless it has `x-` keys,
for which a name has no room. The one thing that does not come back letter by letter is a camera whose angles are those of `side` or
`three-quarter`, written as angles: mirrored twice it has the name. It is the same view.

Example: `root: { yaw: 20, roll: 5, position: [0.1, 0, 0] }`, `spine: { flex: 10, abduct: 15, twist: 5 }` and
`forearmL: 90` in `joints`, and the aimed upperArmL of 4.2. Its mirrored document has
`root: { yaw: -20, roll: -5, position: [-0.1, 0, 0] }`, `spine: { flex: 10, abduct: -15, twist: -5 }`,
`forearmR: 90` and `upperArmR: { azimuth: -30, elevation: -20, twist: 10 }`.

| Landmark | x | y | z |
|---|---|---|---|
| chest | 0.129507 | 0.264552 | 0.019605 |
| wristL | 0.375898 | 0.337996 | 0.096843 |
| chest, mirrored | -0.129507 | 0.264552 | 0.019605 |
| wristR, mirrored | -0.375898 | 0.337996 | 0.096843 |

## 6. The pose

#### `pose`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `asanakit` | the number 4 | required | version of the format |
| `kind` | `pose` | required | |
| `id` | id | required | which object this is. It must never change, also when the name does |
| `name` | text, not empty | required | the common English name |
| `sanskrit` | text | - | the Sanskrit name in IAST letters |
| `translation` | text | - | what the Sanskrit name means, word by word |
| `aliases` | list of text, none empty | `[]` | other names somebody may search for |
| `family` | text | - | kind of posture. Any text; recommended: standing, forward-fold, seated, twist, backbend, core, arm-support, arm-balance, inversion, supine, restorative, transition |
| `difficulty` | integer 1 to 5 | - | 1 is easy |
| `description` | text | - | |
| `tags` | list of text | `[]` | |
| `breath` | `inhale`, `exhale`, `hold`, `free` | - | |
| `drishti` | see below | - | where the eyes look |
| `cues` | list of text | `[]` | what a teacher says |
| `shows` | `left`, `right` | - | the side the figure shows, section 7 |
| `contact` | list of landmarks | `[]` | what touches the floor, section 8 |
| `expect` | list of relations | `[]` | what must be true of the figure, section 8 |
| `extends` | map | - | the base of a variation, section 9 |
| `figure` | map | `{}` | the posture |
| `props` | list | `[]` | things in the room |
| `annotations` | list | `[]` | marks on the picture |
| `muscles` | map | `{}` | |
| `camera` | preset or map | `front` | where the picture is taken from |
| `counterposes` | list of ids | `[]` | poses that balance this one. Checked: each must exist |
| `cautions` | list of text | `[]` | |
| `modifications` | list | `[]` | easier or other ways to do it |
| `references` | list | `[]` | books that show the posture |
| `review` | map | - | who checked the figure against what |
| `source` | text | - | where the data came from |
| `derivedFrom` | list | `[]` | what it was made from, section 10 |
| `updated` | date | - | last change |
| `by` | text | - | who made it |

An **id** matches `^[a-z0-9]+(-[a-z0-9]+)*$`.

The values of `drishti`: `nasagra` (tip of the nose), `bhrumadhya` (between the eyebrows), `nabhi` (navel),
`angustha-madhya` (thumbs), `hastagra` (hand), `padayoragra` (toes), `parsva` (far to the side), `urdhva` (up).
These are the nine gazes of Ashtanga yoga: far to the right and far to the left are both `parsva`. The list and the names
follow https://ashtanga.yoga/primary-series-outline, written without diacritics and with `nabhi` for nābhicakra.
K. Pattabhi Jois, *Yoga Mala* (2010 edition), has no such list. Its method for the first Surya Namaskara names two of
them, the tip of the nose and between the eyebrows, and puts the eyes on the navel in the 6th vinyasa.

#### `pose.figure`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `grounded` | true or false | `true` | put the lowest point on the floor, section 4 |
| `root` | map | `{}` | how the whole figure stands in the room |
| `joints` | map from bone to joint value | `{}` | bones turned against their parent, 4.1 |
| `aim` | map from bone to direction | `{}` | bones pointed in a direction, 4.2 |

A bone must not be in both `joints` and `aim`. A bone in neither follows its parent.

#### `pose.figure.root`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `position` | three numbers, each from -100 to 100 | `[0, 0, 0]` | where hipCenter is. With `grounded`, the second number has no effect |
| `yaw` | degrees, -360 to 360 | `0` | positive turns the figure to face its left |
| `pitch` | degrees, -360 to 360 | `0` | positive tips it forward; 90 is face down |
| `roll` | degrees, -360 to 360 | `0` | positive lifts its left side, so it leans to its right |
| `scale` | number from 0.0001 to 10 | `1` | size |

Why `scale` ends at 10 and `position` at 100: together they keep every point of a figure less than 128 from the middle of
the room. A number of single precision, which is what a GLB file and a physics engine hold, is exact to 0.000008 there. That is
less than the 0.00001 by which a GLB may differ between machines ([PROMISE.md](PROMISE.md)). Farther out the rounding would
become visible: at 10000 it is a thousandth of a stature, and at 10 to the power of 16 a whole figure falls into one point.
Nobody needs more: 100 statures are about 170 metres. A program may solve a skeleton outside these limits, but no file can ask for it.

#### `pose.figure.joints`

A joint value is a number, which is `flex`, or a map. All angles are from -360 to 360.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `flex` | degrees | - | bends forward; a knee bends back, a foot lifts its toes, a girdle bone swings forward |
| `extend` | degrees | - | the same as negative `flex` |
| `abduct` | degrees | - | away from the middle; trunk bones lean to the figure's left, girdle bones rise |
| `adduct` | degrees | - | the same as negative `abduct` |
| `twist` | degrees | - | external rotation; trunk bones turn to the figure's left |
| `externalRotation` | degrees | - | the same as `twist` |
| `internalRotation` | degrees | - | the same as negative `twist` |

A missing movement is 0. A map must not name one axis twice: at most one of `flex` and `extend`, one of `abduct`
and `adduct`, one of `twist`, `externalRotation` and `internalRotation`. The forearm counts its twist from the
palm facing forward: internal rotation of 90 is thumb forward. Which angles a real joint reaches is not part of the
format.

#### `pose.figure.aim`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `azimuth` | degrees, -360 to 360 | `0` | 0 is where the root faces, 90 the figure's left, 180 behind |
| `elevation` | degrees, -90 to 90 | required | 0 is level, 90 straight up along the root, -90 straight down |
| `twist` | degrees, -360 to 360 | `0` | turn about the bone, as in `joints` |

At elevation 90 and -90 the azimuth must be 0, also when the elevation only becomes 90 or -90 by rounding to 6
decimals. A bone that points level and straight ahead is `{ elevation: 0 }`. An empty map is an error: a bone that is
to follow its parent is left out of `aim`.

#### `pose.muscles`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `engaged` | list of muscles | `[]` | what works |
| `stretched` | list of muscles | `[]` | what gets longer |

An entry is the name of a muscle, which means both sides, or the name with `L` or `R` at the end, which means only the
figure's own left or right. rectusAbdominis lies in the middle and has no form with a side.

| Both sides | Left | Right |
|---|---|---|
| deltoid | deltoidL | deltoidR |
| rotatorCuff | rotatorCuffL | rotatorCuffR |
| biceps | bicepsL | bicepsR |
| triceps | tricepsL | tricepsR |
| forearmFlexors | forearmFlexorsL | forearmFlexorsR |
| pectoralis | pectoralisL | pectoralisR |
| latissimus | latissimusL | latissimusR |
| trapezius | trapeziusL | trapeziusR |
| serratus | serratusL | serratusR |
| erectorSpinae | erectorSpinaeL | erectorSpinaeR |
| obliques | obliquesL | obliquesR |
| gluteus | gluteusL | gluteusR |
| hipFlexors | hipFlexorsL | hipFlexorsR |
| quadriceps | quadricepsL | quadricepsR |
| hamstrings | hamstringsL | hamstringsR |
| adductors | adductorsL | adductorsR |
| gastrocnemius | gastrocnemiusL | gastrocnemiusR |
| tibialisAnterior | tibialisAnteriorL | tibialisAnteriorR |
| rectusAbdominis | - | - |

A list must name a muscle only once, so that there is one way to write each thing: the bare name beside a form with a side,
both forms with a side, and the same entry twice are errors with the code `muscle-twice`. Between the two lists there is no such rule.
Where both name the same side of a muscle, that side is drawn as one that works, and the other side as its own list says: with
`engaged: [quadricepsL]` and `stretched: [quadriceps]` the left one works and the right one is stretched.

#### `pose.camera`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `azimuth` | degrees, -360 to 360 | `0` | 0 looks at the front of a figure without yaw; positive walks to its left side |
| `elevation` | degrees, -90 to 90 | `0` | 90 looks straight down |
| `roll` | degrees, -180 to 180 | `0` | positive turns the picture counterclockwise |

Or one of these names:

| Name | azimuth | elevation |
|---|---|---|
| front | 0 | 0 |
| back | 180 | 0 |
| left | 84 | 0 |
| right, side | -84 | 0 |
| three-quarter | -45 | 10 |
| top | 0 | 90 |
| bottom | 0 | -90 |

The camera is orthographic. A point `v` of the room is at `Rot(z, roll) Rot(x, elevation) Rot(y, -azimuth) v`: `x` to
the right and `y` up in the picture, `z` toward the viewer.

#### `pose.modifications`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `text` | text, not empty | required | |
| `prop` | a prop type | - | the prop it needs |

#### `pose.references`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `book` | text, not empty | required | |
| `page` | integer above 0 | - | |
| `plate` | integer above 0 | - | number of the picture |

#### `pose.review`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `status` | `draft`, `reviewed` | required | |
| `date` | date | - | must be given when the status is `reviewed` |
| `reference` | text | - | what the figure was compared with; must be given when the status is `reviewed` |

### 6.1 Props

A prop has a `type`. It stands in the room and never moves the figure. A place given as a landmark follows the
solved figure.

A measure ends at 14 statures, about 24 metres on a person, and a place at 100, like that of a figure. The largest figure has
a scale of 10, and a mat of the usual length for it is 13.5 long. With these limits a thing that stands in the room stays within
128 of its middle, where the numbers of a GLB file are exact enough, see `pose.figure.root`.

#### `pose.props.ground`

A round, level piece of the floor with its middle above `x` 0, `z` 0. It reaches beyond the figure in every direction: where
`width` is too small for that, a program shows a larger piece.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `ground` | required | |
| `y` | number from -100 to 100 | `0` | height |
| `width` | number from 0.0001 to 14 | `1.6` | its diameter |

#### `pose.props.mat`

A flat box. Its top is at `y`, and it reaches down by `thickness`.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `mat` | required | |
| `at` | two numbers, each from -100 to 100 | `[0, 0]` | `x` and `z` of its middle |
| `y` | number from -100 to 100 | `0` | height of the top |
| `width` | number from 0.0001 to 14 | `0.38` | along `x` when `yaw` is 0 |
| `length` | number from 0.0001 to 14 | `1.35` | along `z` when `yaw` is 0 |
| `thickness` | number from 0.0001 to 14 | `0.006` | |
| `yaw` | degrees, -360 to 360 | `0` | turn about `y`, right-handed |

#### `pose.props.block`

A box that bears the landmark: straight below the landmark is its middle, and the landmark is on its upper face. No part of
it is below the floor: where the landmark is too low for that, the block stands on the floor and the landmark is inside it.
Its depth, along `z`, is two thirds of its `width`, as with a real block.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `block` | required | |
| `at` | landmark | required | what it bears |
| `rotation` | degrees, -360 to 360 | `0` | turn about `z`, right-handed |
| `width` | number from 0.0001 to 14 | `0.22` | along `x` when `rotation` is 0 |
| `height` | number from 0.0001 to 14 | `0.12` | along `y` when `rotation` is 0 |

#### `pose.props.strap`

A quadratic Bezier curve in the room. Its control point is the middle between the two ends, lowered along `y` by the size of
`sag`.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `strap` | required | |
| `from` | landmark | required | |
| `to` | landmark | required | |
| `sag` | number from -14 to 14 | `0.02` | the sign does not count |

#### `pose.props.wall`

An upright plane that stands on the floor. It has no end, so it has no measures: a program shows a piece that is higher and
wider than the figure. It never covers the figure, also when the camera is behind it.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `wall` | required | |
| `at` | two numbers, each from -100 to 100 | `[0, -0.9]` | `x` and `z` of a point it goes through |
| `yaw` | degrees, -360 to 360 | `0` | where its face looks: 0 is `+z`, 90 is `+x` |

#### `pose.props.bolster`

A round cushion with flat ends that lies on its side: a cylinder.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `bolster` | required | |
| `at` | two numbers, each from -100 to 100 | `[0, 0]` | `x` and `z` of its middle |
| `y` | number from 0 to 100 | `0` | height of its underside |
| `length` | number from 0.0001 to 14 | `0.4` | along `z` when `yaw` is 0 |
| `diameter` | number from 0.0001 to 14 | `0.13` | |
| `yaw` | degrees, -360 to 360 | `0` | turn about `y`, right-handed |

#### `pose.props.chair`

A chair with four upright legs, a level seat and an open back. With `yaw` 0 somebody who sits on it looks to `+z`, and the
back stands at the `-z` edge of the seat.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `chair` | required | |
| `at` | two numbers, each from -100 to 100 | `[0, 0]` | `x` and `z` of its middle |
| `y` | number from 0 to 100 | `0` | height of its underside |
| `width` | number from 0.0001 to 14 | `0.28` | along `x` when `yaw` is 0 |
| `depth` | number from 0.0001 to 14 | `0.28` | along `z` when `yaw` is 0 |
| `seatHeight` | number from 0.0001 to 14 | `0.25` | from its underside to the top of the seat |
| `backHeight` | number from 0.0001 to 14 | `0.21` | how far the back rises above the seat |
| `yaw` | degrees, -360 to 360 | `0` | turn about `y`, right-handed |

#### `pose.props.blanket`

A folded blanket: a flat box. Its underside is at `y`, unlike a mat, whose top is.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `blanket` | required | |
| `at` | two numbers, each from -100 to 100 | `[0, 0]` | `x` and `z` of its middle |
| `y` | number from 0 to 100 | `0` | height of its underside |
| `width` | number from 0.0001 to 14 | `0.45` | along `x` when `yaw` is 0 |
| `length` | number from 0.0001 to 14 | `0.3` | along `z` when `yaw` is 0 |
| `thickness` | number from 0.0001 to 14 | `0.02` | of all layers together |
| `yaw` | degrees, -360 to 360 | `0` | turn about `y`, right-handed |

### 6.2 Annotations

An annotation has a `type` and is drawn in the picture, on top of the figure. It holds on to landmarks only.
Lengths are in statures, measured in the picture, and end at 14 like those of a prop. "To the left of the way from A to B" means as seen when walking
from A to B in the picture. `color` is a CSS colour.

Everything an annotation draws is inside the picture, and on a sheet inside its cell. A text longer than ten times its
font size is broken into lines. The text of a `line`, `plumb` or `point` stands on the side away from the middle of the
figure, that of a `line` nearer to level than to upright stands above it.

#### `pose.annotations.angle`

The angle at one landmark between two others. The number is the angle in space, the same from every camera. The arc
runs from limb to limb as they are drawn, so its opening can differ from the number. Where a limb points at the camera
(it is drawn shorter than a fifth of its length) there is no arc, only the number. Where `from` or `to` is at the same
point as `at`, there is no angle and neither arc nor number nor label.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `angle` | required | |
| `at` | landmark | required | |
| `from` | landmark | required | |
| `to` | landmark | required | |
| `radius` | number from 0.0001 to 14 | `0.06` | |
| `label` | text | - | without it, the angle in whole degrees |
| `color` | text | - | |

#### `pose.annotations.line`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `line` | required | |
| `from` | landmark | required | |
| `to` | landmark | required | |
| `dashed` | true or false | `true` | |
| `extend` | number from 0 to 14 | `0` | how far it goes on past both ends |
| `label` | text | - | |
| `color` | text | - | |

#### `pose.annotations.plumb`

An upright line through a landmark, as high as the picture. Where names or cues are printed above or below the figure, it
ends at them.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `plumb` | required | |
| `at` | landmark | required | |
| `dashed` | true or false | `true` | |
| `label` | text | - | |
| `color` | text | - | |

#### `pose.annotations.arrow`

An arrow that points at the camera is a dot.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `arrow` | required | |
| `from` | landmark | required | |
| `to` | landmark | required | where the head is |
| `curve` | number from -14 to 14 | `0` | how far the control point of its quadratic Bezier curve lies to the left of the middle |
| `label` | text | - | |
| `color` | text | - | |

#### `pose.annotations.label`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `label` | required | |
| `at` | landmark | required | |
| `text` | text | required | |
| `offset` | two numbers, each from -14 to 14 | `[0.08, 0.04]` | from the landmark to the text, right and up |
| `label` | text | - | not drawn |
| `color` | text | - | |

#### `pose.annotations.point`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `type` | `point` | required | |
| `at` | landmark | required | |
| `label` | text | - | |
| `color` | text | - | |

## 7. Sides

A pose is **symmetric** when its solved figure equals its own mirror image: solve it with `yaw` 0, `position`
[0, 0, 0] and `grounded` false, swap the left and right names, negate every `x`, and no landmark moves by more than
0.000001. The thumb, the outer toes and the nose, which show how a hand, a foot and the head are turned, must not move
either: a figure that turns one palm has a side. They are at [0.032, -0.036, 0] from the start of a left hand,
[0.024, -0.031, 0.082] from the start of a left foot and [0, 0, 0.0546] from headCenter, turned with the bone. `pitch` and `roll` count, because a body lying on its side has a side.

A symmetric pose must not have `shows`. Every other pose must have it. `shows: right` says that the figure as
written is what a teacher calls the right side. Checked on the solved figure.

## 8. What must be true of a figure

These fields are claims. They never move the figure. A program that checks a pose must report every claim that
is false. Lengths are statures, multiplied by `scale`.

`contact` lists the landmarks on the floor. The claim holds when the part of the body that the landmark stands for is at
most 0.02 above the lowest place of the whole body. That is three centimetres on a person: about one for flesh and mat, the rest for
whole degrees and a rig without fingers.

A body is thicker than its joints, so the floor is measured at its surface. The lowest place of a ball is its radius below its
centre, and the lowest place of an ellipsoid with the half axes `a`, `b`, `c` along its own unit vectors `u`, `v`, `w` is
`sqrt((a u.y)^2 + (b v.y)^2 + (c w.y)^2)` below it.

| Landmark | Part of the body | Its shape |
|---|---|---|
| hipCenter | the seat | the balls of both hip joints, 0.042, and the ellipsoid 0.1035 wide, 0.05 deep, 0.042 high between them |
| hipJoint | one buttock | ball of 0.042 |
| waist | the waist | ellipsoid 0.068 wide, 0.043 deep, 0.03 high |
| chest | the ribs up to the shoulders | the trunk from the start to the end of thorax, 0.078 wide, 0.053 deep, 0.03 high below and 0.056, 0.042, 0.027 above |
| neckBase | the trunk between the shoulders | the upper one of these two |
| shoulder | the joint or the shoulder blade, whichever is lower | ball of 0.027, or halfway from its lowest place to that of the trunk in the middle of thorax |
| headCenter | the skull, whichever side of it is down | ellipsoid 0.046 wide, 0.0495 deep, 0.062 high |
| headTop | the crown | the landmark itself |
| elbow, wrist, knee | the joint | balls of 0.021, 0.014 and 0.029 |
| handTip | the fingers | ellipsoid 0.016 wide, 0.007 deep, 0.013 long around [-0.001, -0.055, 0] of the hand |
| ankle | the heel | ball of 0.018, and the heel pad 0.031 below the ankle |
| toe | the front of the foot | the sole from the ball of the foot to the toes, 0.031 below the ankle |

The numbers are half sizes, and the whole body is the hull of these shapes along its bones: `packages/engine/src/core/body.ts`
has them all. For a claim of `expect` the floor is `y = 0`, or lower where the body lies on it with something thicker than its joints: the
lowest place of the body, minus the lowest start or end of a bone if that is below 0, and never above 0.

#### `pose.expect`

An entry names exactly one relation, and beside it only the limit of that relation. The two landmarks of a relation
are different ones. A claim compares the measured value with the limit after both are rounded to six decimals.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `touch` | two landmarks | - | their distance is at most `within`; without it 0.05 |
| `apart` | two landmarks | - | their distance is at least `atLeast`, which must be given |
| `onFloor` | landmark | - | its part of the body, as for `contact`, is at most `within` away from the floor; without it 0.02 |
| `offFloor` | landmark | - | its part of the body is at least `atLeast` above the floor; without it 0.05 |
| `level` | two landmarks | - | their heights differ by at most `within`; without it 0.03 |
| `stacked` | two landmarks | - | the first is higher, and seen from above they are at most `within` apart; without it 0.05 |
| `straight` | `kneeL`, `kneeR`, `elbowL`, `elbowR` | - | the joint is bent by at most `within` degrees; without it 10 |
| `bent` | `kneeL`, `kneeR`, `elbowL`, `elbowR` | - | the joint is bent by at least `atLeast` degrees; without it 30 |
| `twist` | degrees from -180 to 180, not 0 | - | how far the shoulders are turned against the hips |
| `faces` | `up`, `down` | - | where the front of the trunk looks |
| `forward` | two landmarks | - | seen from above, the way from the first to the second is at most `within` degrees off the front of the figure; without it 20 |
| `backward` | two landmarks | - | the same for the way behind the figure |
| `leftward` | two landmarks | - | the same for the figure's left |
| `rightward` | two landmarks | - | the same for the figure's right |
| `within` | number from 0.0001 | - | limit of `touch`, `onFloor`, `level` and `stacked`; limit of `straight` and of the four ways in degrees, from 1 to 180 |
| `atLeast` | number from 0.0001 | - | limit of `apart` and `offFloor`; limit of `bent` in degrees, from 1 to 180 |

The turn of the shoulders: `n` is the unit vector from hipCenter to chest. `u` goes from hipJointR to hipJointL and
`v` from shoulderR to shoulderL, both without their part along `n`. The turn is
`atan2(n . (u x v), u . v)`, positive when the chest turns to the figure's left. `twist: 30` holds when the turn is
30 or more, `twist: -30` when it is -30 or less.

The bend of a joint is the angle between its two bones: for a knee from hip joint to knee and from knee to ankle, for an
elbow from shoulder to elbow and from elbow to wrist. A straight limb has 0, a right angle 90, the same number as
`shinL: 90` in `joints`. The direction of the bend does not count.

The front of the trunk is the direction `v0 x n`, with `v0` from shoulderR to shoulderL: at rest it is `z`. `faces: up`
holds when the angle between it and `[0, 1, 0]` is at most 45 degrees, `faces: down` the same with `[0, -1, 0]`. The
limit is fixed. The shoulders decide, so a supine twist faces up although its hips lie on their side.

The four ways count from where the root faces, its `yaw`, and not from a twisted hip or chest. With `d` the way from the first
landmark to the second without its height, and `t` the turn 0 for `forward`, 90 for `leftward`, 180 for `backward` and -90 for
`rightward`, the measured value is the angle between `d` and `[sin(yaw + t), 0, cos(yaw + t)]`. Where `d` has a length of at most
0.000001 times `scale`, the one landmark is straight over the other and every claim of a way is false.

A figure can have nothing to measure `twist` or `faces` by: hipCenter and chest are one point, or `u` or `v` has no length
without its part along `n`. A length of at most 0.000001 times `scale` counts as none, because only rounding gives it a direction.
Then every claim of `twist` is false; without `n` or `v` so is every claim of `faces`.

Example: `expect: [{ touch: [ankleL, hipJointR], within: 0.14 }, { twist: 30 }, { straight: kneeR }, { faces: up }]`.

Why these numbers and these three beside the distances:

- `offFloor` is what separates a balance, a squat or a lifted chest from the same figure at rest. 0.05 is more
  than twice what counts as touching. A seat on the heels is at about 0.06 and still sits, so a claim about lifted hips needs
  its own limit, such as 0.1.
- `straight` and `bent` are angles, because a distance hardly sees a bend: a leg bent by 33 degrees is still 0.47 long
  from hip to ankle, and 0.49 when straight. Between 10 and 30 degrees a limb is neither, so both can be false.
- The four ways tell a leg held out to the side from one held out in front. Both are as high and as straight, and the hand holds the
  foot in both. 20 degrees is more than the legs of the balances in the library are off (13), and less than a leg halfway to the front.
- `faces` tells lying on the back from lying on the front, where every landmark has the same height.
- An angle uses the same two limit fields as a length. A value below 1 is refused there, because it is a length written by
  mistake.

## 9. Variations

#### `pose.extends`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `id` | id | required | the base |
| `hash` | hash | - | the exact content of the base, section 12 |

A pose with `extends` holds only what differs from its base. `hash` must be given, except between two poses of one
library, such as the bundled one, which is published as one unit. When a `hash` is given it decides, in a library too: another
pose with the same `id` must not take the place of the one that is meant.

- The base must not have `extends` itself. A variation of a variation names the same base and carries all
  differences.
- A base that cannot be found is an error that names it. When a `hash` is given, only a base with this hash may be used. A
  program that has the base in another version only must refuse the variation with the problem `base-changed`, and must not
  draw it with that version. This holds for a pose file and for an entry of a sheet alike.
- The merge works on the documents as written, before defaults are filled in. The result must be a valid pose. A default
  that a variation writes, such as `camera: front`, is a difference like any other, so a program that writes the
  variation again must keep it.

| Part | Rule |
|---|---|
| `asanakit`, `kind`, `id`, `name` | always from the variation, which must have them |
| `extends`, `derivedFrom`, `updated`, `by`, `review`, keys with `x-` at every level | never taken from the base |
| `figure`, `root`, `muscles` | key by key |
| `joints`, `aim` | bone by bone; the value of a bone is replaced as a whole |
| a bone given a value in `joints` or `aim` | is removed from the other one of the base |
| everything else, lists and `camera` too | replaced as a whole |
| `null` | removes the value of the base, so the default counts again |

`null` is allowed only in a pose with `extends`, and not for the four fields of the first line. Removing something
the base does not have is no error. `null` for a bone in `joints` says nothing about `aim`, and the other way round. Inside
a value that is replaced as a whole, such as one bone or the `camera`, `null` is an error. The value of an `x-` key may be
`null`, as everywhere.

So every whole pose can be said as a variation of any other one. The smallest variation that means a pose gives only
what is other content by section 12, and the history and the `x-` keys of the pose, which no base can give. In it, a map
of the base that is gone as a whole is one `null`, and a bone that is at rest now is `null` in the map where the base has it.

## 10. Origin

#### `pose.derivedFrom`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `id` | id | required | |
| `name` | text, not empty | required | its name at that time |
| `hash` | hash | required | its content at that time |
| `by` | text | - | who made it |

The list starts with the nearest parent. A copy puts its parent in front and keeps the older entries. An entry must
never be changed later. A pose whose only parent is the base in `extends` leaves the list out. A sheet and a section
of a sheet have the same list. The entries of a section name the sheets it was taken from: first the nearest one, then
the entries the section had there, or those of that sheet when it had none. The list has no effect on the figure, the
picture or the hash.

A copy is the whole document under another `id`, with these differences:

| Part | In the copy |
|---|---|
| `id` | a new one, never the one of the parent |
| `derivedFrom` | the parent with its `id`, `name`, `hash` and `by`, then the entries the parent has |
| `by`, `updated` | left out: they speak of the parent. Its author stays named in `derivedFrom` |
| `review` | left out: nobody has checked the copy |
| `extends` | the same base, always with its `hash`, because the copy may leave the library of its parent |
| everything else, `source` and keys with `x-` too | as it is. Sections and embedded poses keep a history of their own |

The hash of a variation is the one of its whole pose, section 12, so copying one needs its base. What has no hash cannot
be copied this way: a variation whose base has changed, and a sheet that names a pose it does not have.

A variation that is written out as a whole pose, so that it can travel without its base, is no copy: it keeps its `id` and its
hash. The base goes to the end of `derivedFrom`, because `extends` no longer names it.

## 11. The sheet

#### `sheet`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `asanakit` | the number 4 | required | |
| `kind` | `sheet` | required | |
| `id` | id | required | |
| `name` | text, not empty | required | printed at the top |
| `description` | text | - | printed below the name |
| `footer` | text | - | printed at the bottom of every page |
| `print` | map | `{}` | |
| `startSide` | `left`, `right` | `right` | the side that comes first when a step has both |
| `sections` | list | `[]` | |
| `poses` | list | `[]` | every pose the steps use |
| `derivedFrom` | list | `[]` | as `pose.derivedFrom` |
| `updated` | date | - | |
| `by` | text | - | |

#### `sheet.print`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `paper` | `a4`, `letter` | `a4` | 210 x 297 mm, 215.9 x 279.4 mm |
| `orientation` | `portrait`, `landscape` | `portrait` | |
| `columns` | integer 1 to 8, or map | `4` | figures in a row: so many, or as many as it takes to keep to a number of pages |
| `style` | `stick`, `blueprint`, `outline`, `solid`, `anatomy` | `stick` | how the figure is drawn |
| `show` | map | `{}` | what is printed |

#### `sheet.print.columns`

As a map, `columns: { pages: 2 }`:

| Field | Type | Default | Meaning |
|---|---|---|---|
| `pages` | integer from 1 | needed | the most pages the sheet may fill |

A program that lays the sheet out then chooses 1 to 8 figures in a row, and may draw the figures smaller, but no words. Of
all choices that keep to the pages it takes one that tears no word, if there is one, then the one with the largest figures, then the
one with the fewest in a row. The file keeps the wish and not the number that was found, because that number is another one on other
paper or with one step more. A sheet that needs more pages gets the fewest it can have, and the program says so; the file is right all the same.

#### `sheet.print.show`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `sanskrit` | true or false | `true` | Sanskrit name of the pose |
| `breath` | true or false | `true` | sign for the breath of the step |
| `numbers` | true or false | `true` | number of the step |
| `cues` | true or false | `false` | cues of the pose |
| `notes` | true or false | `true` | note of the step |
| `count` | true or false | `true` | how long the step is held: `count` when it is more than 1, or `seconds` as a time |
| `side` | true or false | `true` | L or R |

Each switch counts for itself. The label of a step, the name of the sheet and its sections, `description`, `footer` and a
`repeat` above 1 have no switch: they are printed when they are there, those of a section without steps too. No text is cut off.

#### `sheet.sections`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `name` | text | required | |
| `repeat` | integer above 0 | `1` | how often the section is practised; its steps are drawn once |
| `steps` | list | required | |
| `derivedFrom` | list | `[]` | as `pose.derivedFrom` |

#### `sheet.sections.steps`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `pose` | id | required | must be in `sheet.poses` |
| `label` | text | - | printed in place of the name of the pose |
| `breath` | `inhale`, `exhale`, `hold`, `free` | - | |
| `count` | integer above 0 | `1` | breaths held |
| `seconds` | integer above 0 | - | time held |
| `side` | `left`, `right`, `both`, `none` | `none` | |
| `note` | text | - | |
| `camera` | as `pose.camera` | - | in place of the camera of the pose |

- `count` and `seconds` must not both be given. The default of `count` holds only without `seconds`.
- `none` draws the pose as written and prints no side. `left` or `right` draws the pose as written when that is
  what it `shows`, and mirrored otherwise. `both` makes two drawings, `startSide` first.
- A step with a side other than `none` must name a pose that has `shows`. Checked when the pose is known.
- The `camera` of a step takes the place of the one of the pose, and is written for the side the pose `shows`, as that one is.
  A mirrored drawing is seen from the mirrored camera, section 5, whichever of the two it is. So the two drawings of `both` are
  mirror pictures of each other, and `left` or `right` alone is drawn as it is in `both`.

#### `sheet.poses`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `id` | id | required | |
| `hash` | hash | - | the exact content of the pose, section 12 |

`hash` must be given in a pin, except between a sheet and a pose of one library, such as the bundled one, which is
published as one unit. There the `id` alone must mean one pose only: a variation whose base is in the list of the sheet and, with other
content, in the library as well must say its `hash`.

An entry is a **pin**, with these two fields and nothing else, or a whole pose as in section 6, embedded. An embedded
pose may leave out `asanakit` and `kind`. An id must not occur twice. The pose a step names is looked up here and nowhere
else. For a pin, a program must find the pose with exactly this hash. When it cannot, it must say so and must not
draw another one in silence. The base of an embedded variation is found by its hash like a pin; it may be a pose of the
same list, which no step has to name for that. An entry that no step
names has no meaning.

So one sheet can be packed in two ways and keeps its hash: with pins, short enough for a link, or with every pose whole, for a
file that needs nothing else. A pose that a reader cannot find by its hash must not become a pin.

## 12. Canonical form and hash

A hash says which exact content a document has. It is written `sha256:` and 64 lowercase hexadecimal digits. The
canonical form is JSON as defined by RFC 8785 (JSON Canonicalization Scheme, https://www.rfc-editor.org/rfc/rfc8785),
of the document after these steps, in this order:

1. Resolve `extends`, section 9, and leave the key out. A pose whose base was not found with its hash has none either.
2. Leave out `derivedFrom`, `updated`, `by`, `review` and every key that starts with `x-`, at every level.
3. In a sheet, write every entry of `poses` as a pin, with the hash of the embedded pose computed by these rules and
   with `asanakit: 4` and `kind: pose` put in. Leave out entries that no step names. Sort by `id`.
4. Round every number to 6 decimals: to the nearest multiple of 0.000001 of its exact binary value, and when two
   are equally near, to the one farther from 0. Negative zero becomes 0.
5. Write every joint value as a map with only `flex`, `abduct` and `twist`, using the equalities of
   `pose.figure.joints`. Leave out those that are 0, and a bone whose map is empty.
6. Bring every string to Unicode normalization form C. It is done here because RFC 8785 must not do it (section 3.1).
7. Leave out every field that equals its default in the tables of this document, starting with the innermost. A map that
   has become empty is equal to the default `{}` and to no other: a `camera` given as a map stays, also as `{}`. An entry
   of a list stays too. A required field stays with every value, such as `elevation: 0` of a bone in `aim`. `count: 1` is
   left out.

`null` cannot occur any more after step 1. The order of a list is content and stays, except in step 3. An azimuth of
-90 and one of 270 are different content, and so are the name of a camera and its angles.

What RFC 8785 then does:

| Subject | Rule | Section |
|---|---|---|
| input | no key twice, numbers are IEEE 754 doubles, strings are not changed | 3.1 |
| white space | none between tokens | 3.2.1 |
| `true`, `false` | as in JSON | 3.2.2.1 |
| strings | `\"`, `\\`, `\b`, `\t`, `\n`, `\f`, `\r`, the other characters below U+0020 as `\u` and four lowercase hexadecimal digits, everything else as it is; a lone surrogate is an error | 3.2.2.2 |
| numbers | the form of ECMAScript, `1e+30`, `4.5`, `0.002`; NaN and Infinity are errors | 3.2.2.3 |
| keys | sorted by UTF-16 code units, at every level | 3.2.3 |
| bytes | UTF-8 | 3.2.4 |

The hash is SHA-256 over these bytes.

A hash holds within one version of the format. `asanakit` is part of the canonical form, so the same pose has another hash in another
version. A reader refuses a document of another version as a whole, section 1, and its pins with it, so no program ever has to
look up a hash of another version. Within version 4 the hash of a valid document must never change: a change of the format that would
change one, such as another default, needs a new version number.

Test vector. This pose, in which the Sanskrit name may be typed with combining accents:

```yaml
asanakit: 4
kind: pose
id: test-vector
name: Test vector
sanskrit: Paścimottānāsana
breath: exhale
shows: right
contact: [toeL, toeR]
camera: side
figure:
  grounded: true
  root: { pitch: 12.3456789, roll: -0.0000001 }
  joints:
    shinL: 30
    shinR: 0
    thighR: { extend: 15, externalRotation: 20 }
  aim:
    spine: { azimuth: 0, elevation: 80 }
    handL: { elevation: 0 }
props:
  - { type: mat, yaw: 90, width: 0.38 }
updated: 2026-12-25
x-note: not part of the hash
```

has this canonical form, one line of 370 bytes:

```json
{"asanakit":4,"breath":"exhale","camera":"side","contact":["toeL","toeR"],"figure":{"aim":{"handL":{"elevation":0},"spine":{"elevation":80}},"joints":{"shinL":{"flex":30},"thighR":{"flex":-15,"twist":20}},"root":{"pitch":12.345679}},"id":"test-vector","kind":"pose","name":"Test vector","props":[{"type":"mat","yaw":90}],"sanskrit":"Paścimottānāsana","shows":"right"}
```

and the hash `sha256:54bbf3f7e64484b0f3b9e2dd67a66d3333caeb263e41f9178c57ed49ee1af6ab`.

This sheet carries the pose as a pin. With the whole pose in place of the pin it is the same content:

```yaml
asanakit: 4
kind: sheet
id: test-sheet
name: Test sheet
startSide: right
sections:
  - name: One
    steps:
      - { pose: test-vector, side: both, count: 5 }
poses:
  - { id: test-vector, hash: "sha256:54bbf3f7e64484b0f3b9e2dd67a66d3333caeb263e41f9178c57ed49ee1af6ab" }
```

It has this canonical form of 264 bytes:

```json
{"asanakit":4,"id":"test-sheet","kind":"sheet","name":"Test sheet","poses":[{"hash":"sha256:54bbf3f7e64484b0f3b9e2dd67a66d3333caeb263e41f9178c57ed49ee1af6ab","id":"test-vector"}],"sections":[{"name":"One","steps":[{"count":5,"pose":"test-vector","side":"both"}]}]}
```

and the hash `sha256:0cd9ec53057851f44747e24425eeaf8fd379e32bf2049b7420672086d19ae129`.

## 13. Collections and files with several documents

#### `collection`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `asanakit` | the number 4 | required | |
| `kind` | `collection` | required | |
| `id` | id | required | |
| `name` | text, not empty | required | |
| `description` | text | - | |
| `items` | list | `[]` | what belongs to it, in order |
| `derivedFrom` | list | `[]` | as `pose.derivedFrom` |
| `updated` | date | - | |
| `by` | text | - | |

#### `collection.items`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `pose`, `sheet` | required | |
| `id` | id | required | |
| `hash` | hash | - | the exact content. Without it, the item as it is now |

An id must not occur twice for one `kind`. A collection has a hash by section 12: its items count as they are written, with their hash or
without, and the documents beside it in a file do not count.

#### `backup`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `asanakit` | the number 4 | required | |
| `kind` | `backup` | required | |
| `date` | date | required | when it was made |
| `items` | list | required | everything that was backed up |

#### `backup.items`

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `pose`, `sheet`, `collection` | required | |
| `id` | id | required | |
| `hash` | hash | required | its exact content |
| `earlier` | list of hashes | `[]` | the hashes it had before, oldest first |

An id must not occur twice for one `kind`. A backup has no hash.

### 13.1 Several documents in one file

A line that starts with `---`, followed by white space or the end of the line, starts a new document. YAML allows no such
line inside a document, not even in a text in quotes; one that is indented is text like any other. Before the first
document there may be a line `---` too, and only comments and a YAML directive before that. In a file with several documents none is ended
with a line `...`. A reader reports such a line and loses nothing for it.

The first document may be a header, which lists the others: the `collection` that is shared, or a `backup`. A `backup` must not
stand anywhere else, and another `collection` only in a file that starts with a backup.

**With a header**, `items` says which documents belong to somebody:

- The document of an item is the one with its `kind`, `id` and `hash`. An item without `hash` is the document with its `kind` and
  `id`, and there must be only one.
- Every other document must be a whole pose that some document of the file names by its hash, in `extends` or as a pin. It
  only came along: the base of a variation in the version it was made from, which may be gone everywhere else. It may
  have the `id` of a document that belongs to somebody. A reader must not give it out as somebody's own.
- In a backup every item must be in the file, and the exact base of every variation too, also of one inside a sheet.
  A base that the sheet carries itself need not be there again.
- In a collection an item with a `hash` may be missing in the file. It is found by its hash like a pin in a sheet.
- The hash of an item must be one that can be compared. A sheet with a pin without `hash` that a step names has none, nor has a
  variation without the `hash` of its base, so a reader reports them. The hash of a variation whose exact base is not in the file can be
  compared only by whoever has that base; in a collection that is no error.
- A damaged document still names a pose by its hash where its `extends` or its list `poses` can be read. A hash in a comment, in a text or
  in `derivedFrom` names none.

**Without a header** every document belongs to somebody, and an `id` must not occur twice for one `kind`.

A reader must check every document alone. It must report a damaged one with its position, counted from 1, and its line, counted in
the whole file, and return the others. What breaks a rule of this section is reported in the same way, and the
documents are returned; of two that must not both be there, the first. A `backup` or a `collection` in the wrong place
is reported and not returned. Two cases concern the whole file:

- When the first document says another format version, the file is refused as a whole, with one error. Every value of its `asanakit` but the
  number 4 is another version, `"4"` in quotes too, also when the document breaks off further down. An `asanakit` without a value, which YAML also writes `null` or `~`, says
  no version, as if the key were not there: such a document is only damaged. A pose inside a sheet does not speak for the file.
- When the header is damaged, nobody knows what only came along. All other documents are returned, and none is said to be somebody's own
  or not. A first document that cannot be read and does not say that it is a `pose` or a `sheet` counts as a damaged header.

A collection with a pose as it is now, a variation of it, and the version of the pose that the variation was made from:

```yaml
asanakit: 4
kind: collection
id: training-2027-k7q2m
name: Teacher training 2027
items:
  - { kind: pose, id: tree-p3x9d, hash: "sha256:..." }
  - { kind: pose, id: low-tree-w2c6r }
---
asanakit: 4
kind: pose
id: tree-p3x9d
name: Tree
---
asanakit: 4
kind: pose
id: low-tree-w2c6r
name: Low tree
extends: { id: tree-p3x9d, hash: "sha256:..." }
---
asanakit: 4
kind: pose
id: tree-p3x9d
name: Tree, first try
```

## 14. Why it is so

1. **Unknown keys are errors.** A misspelled key that is ignored loses somebody's work without a word. `x-` gives
   other programs a place of their own.
2. **`kind` in every document, and no sequence.** The type survives a lost file name. A sequence is a sheet nobody
   has laid out yet; two formats for one idea would be two to maintain.
3. **One version.** One reader for one format is the smallest thing to keep alive for decades. A half-understood
   file is worse than a refused one.
4. **Aimed bones turn with the root, and the roll has a formula.** The whole figure can be turned with one number,
   and the picture does not depend on the habits of a maths library. See below.
5. **No physics in the format.** Settling depends on an engine and its version. It is an option of a program.
6. **Marks and props hold on to landmarks.** A point in the picture is right for one camera only.
7. **`shows`.** Printed sides are only right when the data says which side was drawn.
8. **One name record.** Each of the four fields has one meaning, so a search and a label need no guess.
9. **A closed `drishti`, an open `family`.** There is a fixed set of gazes with fixed names. Teachers sort postures in
   their own ways.
10. **`expect`.** A body can be possible and still not be the asana. The touch or the twist that defines it can be
    checked. It has no words for contact with a prop, a point along a bone, which limb lies on top, inside or outside, a
    greatest twist, or one of two relations: each needs a rule of its own, for few poses.
11. **Variations one level deep, `derivedFrom`, a fixed `id`.** One missing link in a chain would lose the drawing. A
    trail in the file is readable when the parent is gone. A copy drops `review` and `by`, because
    nobody has checked or signed it yet.
12. **A sheet names every pose it uses.** Nothing changes behind a teacher's back.
13. **The schemas are at `https://asanakit.franzai.com/schema/`**: `pose-v4.json`, `sheet-v4.json`,
    `collection-v4.json` and `backup-v4.json`. The address is the `$id` of the schema. A published file must never change.
    A schema says every rule about a document that JSON Schema can say, also between two fields. What it cannot say, so that only a reader
    finds it: that an `id` stands once in the list `poses`, that a step names an entry of that list, that an item stands once in
    `items`, and everything about the text of a file, such as a key that stands twice, an anchor, a tag or half of a character. What needs
    other documents or the solved figure is not in it either: bases, pins, counterposes, `shows`, `contact` and `expect`.
14. **A file with several documents says what belongs to somebody.** A variation may outlive the version it was made from, so that
    version has to travel with it, beside a newer one with the same id. Only a list can tell the two apart. The backup says for
    each item its hash and the earlier ones in one place, so a file that breaks off in the middle is noticed.
15. **A muscle can have a side, as a letter at its end.** In a lunge the two legs do different things, and a picture that colours both says
    something wrong. The letters are those of bones and landmarks. The bare name for both keeps the usual case short.

**The elevation of an aimed bone is always written.** With a default of 0, a level bone would be written as `{}`. Nobody
could tell that from a forgotten number, or from a bone that is left out and follows its parent.

**The roll formula.** Arms and legs move through the whole circle front, up, back, down, and their elbows and knees bend
in the plane of that circle. So the roll must be pure flexion there, without a break. A roll that is smooth on
that circle must break once on the left and once on the right of it. The tilt `w` moves these two breaks away from
where limbs are held: straight out to the side is an ordinary direction, 30 degrees behind it is rare for an arm or
a leg, and the same on the inner side is out of reach. For the trunk the breaks lie below the horizontal, where no
side bend goes; for the girdle bones they lie beyond straight up and down.

Rejected:

- Shortest arc from the rest direction: the whole break lies opposite to rest, and that is an arm overhead.
- Shortest arc by way of a third direction: one break can be put anywhere, but then the circle front, up, back,
  down is no longer pure flexion or has the break on it.
- `a = s` without the tilt: the break is an arm straight out to the side.
- `a` as any fixed direction other than `s`: flexion then turns the limb about its length.
- Twist, abduct and flex computed from the direction: the same break straight out to the side.
- Roll relative to the parent bone: an aimed bone would no longer be independent of its parent.
- No formula, the roll always written in the file: one more number for every bone, and nobody can guess it.

**No flag for mirroring.** With a flag, `contact` and `expect` could mean the figure before or after it. A mirrored
document says what it shows.

**The hash.** Numbers are rounded because nobody can see a millionth of a degree, and a program that computes an angle
twice may differ in the last bit. Strings are normalized because the same accented letter can be typed as one
character or as two, and both look the same; RFC 8785 leaves strings alone, so it happens before. Joint values are
brought to one form because `extend: 10` and `flex: -10` are defined as the same. The `id` counts, the origin and the
dates do not: the hash is about content, not history.
