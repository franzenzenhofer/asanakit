# Authoring poses

You write a body in space, as a small YAML file, and asanakit draws it from any side. This guide takes you, a person or an AI, from an empty
file to an asana that is right. The words and numbers you look up while writing are in the [tables](#tables) at the end. The exact rule
behind each field is in the [format](spec/format-v4.md).

If the pose shall become part of the bundled library, read [its rules](library/README.md) too.

## The loop

1. **Read** how the asana is done, in a book or on a page you can name. Write down what touches the floor, what touches or holds what, which
   knees and elbows are bent, which way the trunk turns, where the eyes look.
2. **Claim** these things in the file, before there is a figure. Claims copied from a finished figure only repeat its mistakes.
3. **Write** the figure from the floor up: legs and pelvis, trunk, arms, head.
4. **Lint.** It says which claims are false and what no body can do.
5. **Look** from three sides, and go back to 3 until every side shows the asana.

`npm install -g @franzenzenhofer/asanakit` gives you the command `asanakit`; in a checkout of this repository `npm run -s dev --` stands in
its place. Four calls are the whole loop, here for a file `equestrian.pose.yaml`:

```bash
asanakit lint equestrian.pose.yaml
for view in front side three-quarter; do
  asanakit render equestrian.pose.yaml --camera $view -w 500 -h 400 --left-color '#0057d9' --right-color '#d90429' -o look-$view.png
done
```

The left arm and leg are then blue, the rest is red. From the front, the left side of the body is on the right. Add
`--camera top` for whatever sits, lies or twists, and `--camera back` for hands behind the back.
`asanakit view equestrian.pose.yaml` writes a page in which you turn the figure yourself. In a checkout it needs the script of that page,
which is not in git: run `npm run build -w packages/three` once before, and again after a change of the viewer.

Where every joint and tip of the body is, in body heights, tells you how far you are off:

```bash
asanakit landmarks equestrian.pose.yaml
```

## The body

The figure is one unit tall, so 0.1 is about 17 cm on a person. It stands on the floor, `y = 0`, and faces `+z`. `+x` is **its own left**,
`+y` is up. All angles are degrees. In names, `L` is its left and `R` its right.

It has 21 [bones](#bones), each hanging on the end of another one, and 22 [landmarks](#landmarks): the joints, the tips of hands and feet,
the head. The trunk is `pelvis`, `spine` (the lower back) and `thorax` (the ribcage). Spread a bend over all three, and a twist mostly over
`thorax`: a lower back hardly turns.

What does not reach, no angle will repair. A straight arm is 0.31 from shoulder to wrist and 0.365 to the fingertips, a leg 0.49 from hip to
ankle, the trunk 0.27 from hips to shoulders. The ankle of a flat foot is 0.03 above the floor, its toe on it.

## Directions

`aim` says where a bone points, from the end nearer the trunk to the other one:

```yaml
aim:
  thighR: { azimuth: 0, elevation: -30 }      # forward and a little down
  shinR: { azimuth: 0, elevation: -90 }       # straight down
  upperArmL: { azimuth: 90, elevation: 0 }    # level, out to its left
  spine: { azimuth: 0, elevation: 50 }        # leaning forward
```

- `azimuth` is the compass: `0` forward, `90` to its left, `-90` to its right, `180` behind.
- `elevation` is the rise: `90` straight up, `0` level, `-90` straight down. It must always be there.

**Aim every bone whose place you know.** You can check a direction by eye, and it stays when you change the bone above. A bone you leave out
goes on where the one above it points: aim the upper arm, and the whole arm is straight. A foot keeps its angle to the shin.

To bring a straight limb from its start to a point that lies `x y z` away: `azimuth` is atan2(x, z), and `elevation` is asin(y / length of
the limb). For a bent limb do it twice, first to the knee or elbow, then on from there.

Standing on a flat foot is `{ elevation: -20 }`: the bone goes from the ankle down to the toe. A foot in the air is easier in `joints`: `0`
is flexed, at a right angle to the shin, and `-60` pointed.

For somebody lying on the back, aim the trunk and the head at `{ azimuth: 180, elevation: 0 }`, on the front at `{ elevation: 0 }`, and the
legs the other way. A trunk is thicker than an arm or a leg, so **the limbs of a lying body slope down**, or they hang in the air: arms
`elevation: -7`, legs `-2` on the back and `-3` on the front, where the feet take `-10`.

With the hips raised, as in a bridge, the trunk goes down to the shoulders: `{ azimuth: 180, elevation: -40 }`. There the neck rises again,
`{ azimuth: 180, elevation: 20 }`, or the back of the head holds the shoulders up. The head is level, and the arms take `-5`.

### Turns, and angles against the bone above

`joints` turns a bone against the one it hangs on. A bone is in `aim` or in `joints`, never in both.

```yaml
joints:
  forearmL: 90                          # a bare number bends: the elbow by 90 degrees
  thorax: { twist: -35 }                # the chest turned to its right
  upperArmR: { abduct: 80, twist: 20 }  # away from the body, and rolled outward
```

Use it for twists of the trunk, neck and head, and for hands. The [table of joint ranges](#joint-ranges) has every movement by its
anatomical name, its sign and how far it goes. Signs of a limb count from its own side, so the same numbers give the mirror image.

A `twist` is a turn of a bone about its own length. In `aim` its sign is the same, but it counts from the front of the figure, not from the
bone above: `spine` at -10 and `thorax` at -44 turn the ribs by 34 on the lower back. A limb needs it only for the palm, or where the next
bone is in `joints`, because it decides which way a knee or an elbow faces.

### The root

`root` turns the finished figure as one piece, with everything in `aim`: `yaw` to its left, `pitch` forward, `roll` up on its left side.
Leave it out until you need it, as for a body that lies on its side. asanakit puts the lowest point on the floor by itself.

## Sides

A file shows one side of an asana, and `shows: right` or `shows: left` says which. A pose that is equal on both sides must not say it. Lint
knows the difference; one turned palm, foot or head is enough. The side is that of the leg in front, or of the one that is lifted, bent or
folded while the other is not. In the bundled library it is always the right one. The other side is never written: a practice sheet makes it
from the file.

## Contacts and claims

`contact` names every landmark that is on the floor, and `expect` what else makes this body this asana. Neither moves the figure; lint
measures them. How far a part is from the floor counts from its skin, not from the joint that `landmarks` prints, and up to 0.02, about
3 cm, is on the floor.

```yaml
expect:
  - { touch: [ handTipL, kneeR ], within: 0.06 }   # a hand on the knee
  - { apart: [ ankleL, ankleR ], atLeast: 0.4 }    # a long stance
  - { offFloor: hipCenter, atLeast: 0.15 }         # the hips are high; on the heels they are at 0.06
  - { onFloor: hipJointL }                         # they sit
  - { level: [ shoulderL, shoulderR ] }            # equally high
  - { stacked: [ kneeR, ankleR ] }                 # the first above the second
  - { straight: elbowL }
  - { bent: kneeR, atLeast: 80 }
  - { twist: -30 }                                 # chest against hips, here to its right
  - { faces: up }                                  # the front of the trunk; or down
  - { rightward: [ hipJointR, ankleR ] }           # the leg goes out to its right, seen from above
  - { leftward: [ hipJointL, kneeL ], within: 40 } # the knee to its left, and a little to the front or back
  - { forward: [ ankleL, toeL ] }                  # the foot points where the body faces
  - { backward: [ hipJointL, ankleL ] }            # the leg goes behind it
contact: [ toeR, kneeL ]
```

The [table](#relations) has their usual limits. Three to six that define the asana are enough. Some places have no landmark: `ankleL` stands
for the heel, `hipJointL` for a sit bone, `headCenter` for the head, whichever side of it is down (`headTop` is only the crown), `shoulderL`
and `shoulderR` for the upper back. When a claim is false, change the figure. Change the claim only when you read the source again and find
that it says something else.

## A worked example

The Equestrian Pose, Ashva Sanchalanasana, after [this description](https://sarvyoga.com/equestrian-yoga-pose-ashwa-sanchalanasana/): the
right foot stands between the hands, its knee about above the ankle; the left knee and the top of the left foot are on the mat; the
breastbone reaches forward, the neck is long.

**First the claims.** There is no `figure` yet, so asanakit takes a standing body:

```yaml
# equestrian.pose.yaml
asanakit: 4
kind: pose
id: ashva-sanchalanasana
name: Equestrian Pose
shows: right
contact: [ ankleR, toeR, kneeL, ankleL, toeL, handTipL, handTipR ]
expect:
  - { stacked: [ kneeR, ankleR ] }
  - { apart: [ ankleR, kneeL ], atLeast: 0.35 }
  - { straight: elbowL }
  - { straight: elbowR }
camera: side
```

```console
$ asanakit lint equestrian.pose.yaml
FAIL  ashva-sanchalanasana: "kneeL" is declared as a contact point but sits 0.25 above the ground.
FAIL  ashva-sanchalanasana: "handTipL" is declared as a contact point but sits 0.41 above the ground.
FAIL  ashva-sanchalanasana: "handTipR" is declared as a contact point but sits 0.41 above the ground.
FAIL  ashva-sanchalanasana: "expect.1" is false, apart: [ankleR, kneeL]. In the figure they are 0.27 apart, and at least 0.35 is needed.
FAIL  ashva-sanchalanasana: The figure is the same on both sides, so it cannot show one of them. Take out "shows: right".

0/1 poses sound
```

**The legs.** The right shin is upright, so its knee is at 0.03 + 0.245 = 0.28. The hips shall sink to 0.2: the thigh, seen from the hip,
rises by 0.08 over its length of 0.245, which is 18 degrees. The left thigh goes back and down from 0.2 to the floor, about 47 degrees with
the thickness of a knee left over. Add:

```yaml
figure:
  aim:
    thighR: { elevation: 18 }
    shinR: { elevation: -90 }
    footR: { elevation: -20 }
    thighL: { azimuth: 180, elevation: -47 }
    shinL: { azimuth: 180, elevation: 0 }
    footL: { azimuth: 180, elevation: 0 }
```

```console
$ asanakit lint equestrian.pose.yaml
FAIL  ashva-sanchalanasana: "handTipL" is declared as a contact point but sits 0.10 above the ground.
FAIL  ashva-sanchalanasana: "handTipR" is declared as a contact point but sits 0.10 above the ground.

0/1 poses sound
```

Only the hands are left. **Trunk and arms:** the shoulders have to come down to the length of an arm, 0.365. They are 0.27 from hips that
are 0.2 high, so the trunk rises by a little more than 0.165: 39 degrees. The arms hang straight down.

```yaml
figure:
  aim:
    pelvis: { elevation: 39 }
    spine: { elevation: 39 }
    thorax: { elevation: 39 }
    upperArmL: { elevation: -90 }
    upperArmR: { elevation: -90 }
```

```console
$ asanakit lint equestrian.pose.yaml
FAIL  ashva-sanchalanasana: right hip ("thighR"): flexion of 159° is far outside the range of a trained body, 50° extension to 145° flexion.

0/1 poses sound
```

The hands are down, but no hip folds that far. The message names the joint and its range; the way out is mostly a neighbour. Here the pelvis
stays more upright and the back bends for the rest:

```yaml
figure:
  aim:
    pelvis: { elevation: 55 }
    spine: { elevation: 40 }
    thorax: { elevation: 25 }
```

```console
$ asanakit lint equestrian.pose.yaml
ok    ashva-sanchalanasana

1/1 poses sound
```

A body can do it, and every claim is true. **Now look:**

![First look: from the front the right hand and the right foot are in one place](authoring/example-first-look.png)

From the front the right hand stands on the right foot, and the foot is not between the hands. From the side the back is round and the face
looks at the floor, where the description has the breastbone forward and the neck long. Lint said nothing, because nobody had claimed it.
What the eye finds and a relation can say becomes a claim, so that it stays found. `expect` is now:

```yaml
expect:
  - { stacked: [ kneeR, ankleR ] }
  - { apart: [ ankleR, kneeL ], atLeast: 0.35 }
  - { straight: elbowL }
  - { straight: elbowR }
  - { apart: [ handTipL, ankleR ], atLeast: 0.1 }
  - { apart: [ handTipR, ankleR ], atLeast: 0.1 }
```

```console
$ asanakit lint equestrian.pose.yaml
FAIL  ashva-sanchalanasana: "expect.5" is false, apart: [handTipR, ankleR]. In the figure they are 0.06 apart, and at least 0.1 is needed.

0/1 poses sound
```

The front thigh goes in toward the middle and the arms a little out. For the back to bend the other way the chest has to rise while the
hands stay down. So the hips sink, the back leg gets flatter, and the shoulders draw down. Each part of the back is now at least about as
steep as the one below it, and the head goes on from there:

```yaml
figure:
  joints:
    clavicleL: { abduct: -13 }
    clavicleR: { abduct: -13 }
  aim:
    pelvis: { elevation: 60 }
    spine: { elevation: 56 }
    thorax: { elevation: 69 }
    neck: { azimuth: 180, elevation: 85 }
    head: { azimuth: 180, elevation: 60 }
    upperArmL: { azimuth: 25, elevation: -80 }
    upperArmR: { azimuth: -25, elevation: -80 }
    thighL: { azimuth: 180, elevation: -37 }
    thighR: { azimuth: 15, elevation: 25 }
```

```console
$ asanakit lint equestrian.pose.yaml
ok    ashva-sanchalanasana

1/1 poses sound
```

![Second look: the foot stands between the hands from every side](authoring/example-second-look.png)

Every side shows the description. **The finished file**, with what a teacher wants to read and what the figure was compared with:

```yaml
# equestrian.pose.yaml
asanakit: 4
kind: pose
id: ashva-sanchalanasana
name: Equestrian Pose
sanskrit: Aśva Sañcālanāsana
family: standing
difficulty: 1
description: A long, low lunge. The right foot stands between the hands, the left knee and the top of the left foot rest on the floor, and the chest lifts forward.
breath: inhale
cues:
  - Keep the front knee above the ankle
  - Reach the breastbone forward, the neck long
shows: right
contact: [ ankleR, toeR, kneeL, ankleL, toeL, handTipL, handTipR ]
expect:
  - { stacked: [ kneeR, ankleR ] }
  - { apart: [ ankleR, kneeL ], atLeast: 0.35 }
  - { straight: elbowL }
  - { straight: elbowR }
  - { apart: [ handTipL, ankleR ], atLeast: 0.1 }
  - { apart: [ handTipR, ankleR ], atLeast: 0.1 }
figure:
  joints:
    clavicleL: { abduct: -13 }
    clavicleR: { abduct: -13 }
  aim:
    pelvis: { elevation: 60 }
    spine: { elevation: 56 }
    thorax: { elevation: 69 }
    neck: { azimuth: 180, elevation: 85 }
    head: { azimuth: 180, elevation: 60 }
    upperArmL: { azimuth: 25, elevation: -80 }
    upperArmR: { azimuth: -25, elevation: -80 }
    thighL: { azimuth: 180, elevation: -37 }
    shinL: { azimuth: 180, elevation: 0 }
    footL: { azimuth: 180, elevation: 0 }
    thighR: { azimuth: 15, elevation: 25 }
    shinR: { elevation: -90 }
    footR: { elevation: -20 }
props:
  - type: mat
muscles:
  engaged: [ quadriceps, gluteus ]
  stretched: [ hipFlexors ]
camera: side
review:
  status: reviewed
  date: 2026-12-26
  reference: https://sarvyoga.com/equestrian-yoga-pose-ashwa-sanchalanasana/
```

```console
$ asanakit lint equestrian.pose.yaml
ok    ashva-sanchalanasana

1/1 poses sound
$ asanakit render equestrian.pose.yaml -w 500 -h 400 -o equestrian.png
equestrian.png
```

![The finished Equestrian Pose](authoring/example.png)

## Common mistakes

Each picture has the mistake first and then the repair.

**One hand is too low, and the whole body floats.** The lowest point goes on the floor and lifts the rest with it. When lint says that many
contacts are above the floor by about the same amount, look for the one limb it does not name. Here the arms of a sitting figure hang
straight down and are longer than the trunk is high. Lead them outward or back, or bend the elbows.

![A sitting figure held up by its hands, and one that sits](authoring/mistake-floating.png)

**The root tips the legs too.** To fold forward, `pitch: 100` looks like the quick way, but aimed legs turn with the root. Leave the root
alone, and aim pelvis, spine and head.

![A figure that tips over as a plank, and one that folds](authoring/mistake-root.png)

**The knee bends the wrong way out.** The thigh is aimed to the side and the shin bent with `joints: { shinR: 130 }`, so the foot goes
behind the body instead of to the other thigh. From the front both look alike, and lint is silent. Aim the shin as well.

![A tree whose foot is behind the standing leg, and one whose foot is at it, each from the front and the side](authoring/mistake-knee.png)

**Only the head turns.** A twist is the turn of the shoulders against the hips. Turn `thorax`, a little `spine`, and let the head go on from
there. The claim `twist` finds it, and so does the view from the `top`, where the line of the shoulders crosses the line of the hips.

![Seen from above: a figure that only looks to its right, and one whose chest turns](authoring/mistake-twist.png)

**The palm faces up on the floor.** The `twist` of the forearm turns the palm. Without one, the palm of a level arm is up, and down if the
arm points back; `twist: -170` turns it over. Under an upright arm, `twist: -170` also needs the wrist bent in `joints` with
`{ extend: 88 }`. The default style shows no palm: look with `-s outline`, from the `top` too, and compare the thumb with that of your own hand.

![Hands on the floor with the thumbs outside, and with the thumbs inside](authoring/mistake-palms.png)

And without a picture:

- **Lint warns of an aimed limb and you try one `twist` after the other.** Without a `twist` lint has already turned the limb to where it
  fits best, so a direction is wrong.
- **A folded leg gets a warning about how far it is turned out.** In Lotus and its relatives that is true and stays. In any other pose take
  the turn back.

## Is it the asana?

Lint proves that a body can do it. Whether it is this asana, only the eye can tell, best one that did not draw it: another person or a fresh
AI with the source, the pictures and nothing you say about them. For each view, say what the body does as if you did not know the name, then
compare. Go through:

1. What carries weight is on the floor, and nothing else is.
2. Hands that hold, clasp or press do so, on the correct side of the limb.
3. The trunk turns and bends the way the source says.
4. Knees and feet: bent or straight, how wide, which way the toes and the soles look.
5. `shows` is the side that you see.
6. Head and [`drishti`](#gazes) agree with the source. A gaze at the toes means the foot of the straight leg. Leave `drishti` out when the
   source gives no gaze.
7. Names, `description`, `cues`, `breath` and muscles speak of this form.
8. The pose's own `camera` shows what defines it. A side view from `side` faces picture-right; a figure that opens to the side is clearest
   from `front`, one that is folded on the floor from above, as with `{ azimuth: -60, elevation: 30 }`.

Then write `review`, with the source and the day, and what you decided because the source did not say it. `reviewed` may be set by whoever
compared the figure with a named source from three sides, its author too. A teacher's approval is something else. [The reviewer's
protocol](../.claude/agents/pose-reviewer.md) of this repository has every step in detail.

## Variations and props

A form of an asana names its base and says only what differs. Bones are replaced one by one, lists as a whole ([all
rules](spec/format-v4.md#9-variations)). This one puts blocks under the hands:

```yaml
# equestrian-on-blocks.pose.yaml
asanakit: 4
kind: pose
id: ashva-sanchalanasana-on-blocks
name: Equestrian Pose on Blocks
extends: { id: ashva-sanchalanasana }
contact: [ ankleR, toeR, kneeL, ankleL, toeL ]
figure:
  aim:
    pelvis: { elevation: 72 }
    spine: { elevation: 66 }
    thorax: { elevation: 60 }
    neck: { elevation: 65 }
    head: { elevation: 75 }
props:
  - type: mat
  - { type: block, at: handTipL, width: 0.13, height: 0.09 }
  - { type: block, at: handTipR, width: 0.13, height: 0.09 }
```

`--lib` names the folder in which the base is. A base from the bundled library needs no `--lib`, but its exact content: lint tells you the
line with the `hash` to add. When that base is drawn anew later, your variation keeps the drawing it was made with, and you are told that there
is a newer one.

```console
$ asanakit lint --lib .
ok    ashva-sanchalanasana-on-blocks
ok    ashva-sanchalanasana

2/2 poses sound
```

![The Equestrian Pose with a block under each hand](authoring/variation.png)

A [prop](#props) never moves the figure. The trunk rose until the hands were 0.09 high, the height of the block; `contact` no longer names
them, because they are not on the floor.

## Tables

`npm run docs:update` writes what is between the `generated` comments from the code; do not edit it by hand. `asanakit vocab` prints the
words for a program, and `asanakit schema` the JSON Schema of a file.

### Bones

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
| `hipL` | the start of `pelvis` | 0.062 | left |
| `thighL` | the end of `hipL` | 0.245 | down |
| `shinL` | the end of `thighL` | 0.245 | down |
| `footL` | the end of `shinL` | 0.09 | down 0.342, forward 0.94 |
| `hipR` | the start of `pelvis` | 0.062 | right |
| `thighR` | the end of `hipR` | 0.245 | down |
| `shinR` | the end of `thighR` | 0.245 | down |
| `footR` | the end of `shinR` | 0.09 | down 0.342, forward 0.94 |

<!-- /generated:bones -->

### Landmarks

The places are those of the standing figure, in body heights.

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
| `hipJointL` | the end of `hipL` | 0.062 | 0.521 | 0 |
| `kneeL` | the end of `thighL` | 0.062 | 0.276 | 0 |
| `ankleL` | the end of `shinL` | 0.062 | 0.031 | 0 |
| `toeL` | the end of `footL` | 0.062 | 0 | 0.085 |
| `hipJointR` | the end of `hipR` | -0.061 | 0.521 | 0 |
| `kneeR` | the end of `thighR` | -0.061 | 0.276 | 0 |
| `ankleR` | the end of `shinR` | -0.061 | 0.031 | 0 |
| `toeR` | the end of `footR` | -0.061 | 0 | 0.085 |

<!-- /generated:landmarks -->

### Joint ranges

In degrees. A movement that is not in the table is one the joint does not have, such as a knee moved sideways.

<!-- generated:ranges -->

| Joint | Key | From | To | Positive is | Negative is | Where zero is, and what it hangs on |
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
| `shinL`, `shinR` | `twist` | -30 | 45 | External rotation | Internal rotation | Bent by 5 or less only -10 to 23. The rest comes evenly up to a bend of 30. |
| `footL`, `footR` | `flex` | -85 | 55 | Dorsiflexion | Plantarflexion |  |
| `footL`, `footR` | `abduct` | -30 | 20 | Abduction | Adduction |  |
| `footL`, `footR` | `twist` | -35 | 15 | Eversion | Inversion |  |

An angle under `joints` that is outside its range is a warning, and more than 10 degrees outside an error. Turning out a thigh whose knee is folded, as in Lotus, stays a warning up to 115 degrees.

<!-- /generated:ranges -->

### Fields of `aim`

<!-- generated:aim-fields -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `azimuth` | number, -360 to 360 | `0` | Turn from where the root faces toward the figure's left; 180 = behind. |
| `elevation` | number, -90 to 90 | must be given | Rise from level, always given; 0 = level, 90 = straight up along the root, -90 = straight down. |
| `twist` | number, -360 to 360 | `0` | Turn about the bone, as in `joints`: positive = external rotation, on the trunk to the figure's left. |

<!-- /generated:aim-fields -->

### Fields of `root`

<!-- generated:root-fields -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `position` | [number, -100 to 100; number, -100 to 100; number, -100 to 100] | `[0,0,0]` | [x, y, z] of the middle of the hips, in stature units. A grounded figure finds its height by itself. |
| `yaw` | number, -360 to 360 | `0` | Turn the whole figure in degrees; positive faces it toward its left. |
| `pitch` | number, -360 to 360 | `0` | Tip the whole figure forward in degrees; 90 = horizontal, face down. |
| `roll` | number, -360 to 360 | `0` | Cartwheel the whole figure in degrees; positive lifts its left side. |
| `scale` | number, 0.0001 to 10 | `1` | How many times as large as a figure of one stature. |

<!-- /generated:root-fields -->

### Relations

The claims of `expect`. [Section 8](spec/format-v4.md#8-what-must-be-true-of-a-figure) of the format has the exact measure of each.

<!-- generated:relations -->

| Relation | Takes | Limit | Usual limit | Counted in | Meaning |
| --- | --- | --- | --- | --- | --- |
| `touch` | [a landmark, a landmark] | `within` | 0.05 | body heights | Two landmarks that are at most `within` apart. |
| `apart` | [a landmark, a landmark] | `atLeast` | must be given | body heights | Two landmarks that are at least `atLeast` apart, which must be given. |
| `onFloor` | a landmark | `within` | 0.02 | body heights | A landmark at most `within` away from the floor. |
| `offFloor` | a landmark | `atLeast` | 0.05 | body heights | A landmark at least `atLeast` above the floor. |
| `level` | [a landmark, a landmark] | `within` | 0.03 | body heights | Two landmarks whose heights differ by at most `within`. |
| `stacked` | [a landmark, a landmark] | `within` | 0.05 | body heights | The first landmark is above the second, and seen from above they are at most `within` apart. |
| `straight` | one of `kneeL`, `kneeR`, `elbowL`, `elbowR` | `within` | 10 | degrees | A knee or elbow bent by at most `within` degrees. |
| `bent` | one of `kneeL`, `kneeR`, `elbowL`, `elbowR` | `atLeast` | 30 | degrees | A knee or elbow bent by at least `atLeast` degrees. |
| `twist` | number, -180 to 180 |  |  |  | The shoulders are turned against the hips by at least so many degrees; positive to the figure's left. |
| `faces` | one of `up`, `down` |  |  |  | Where the front of the trunk looks: up when lying on the back, down when lying on the front. |
| `forward` | [a landmark, a landmark] | `within` | 20 | degrees | Seen from above, the way from the first landmark to the second is at most `within` degrees off the front of the figure. |
| `backward` | [a landmark, a landmark] | `within` | 20 | degrees | Seen from above, the way from the first landmark to the second is at most `within` degrees off its back. |
| `leftward` | [a landmark, a landmark] | `within` | 20 | degrees | Seen from above, the way from the first landmark to the second is at most `within` degrees off its left. |
| `rightward` | [a landmark, a landmark] | `within` | 20 | degrees | Seen from above, the way from the first landmark to the second is at most `within` degrees off its right. |

<!-- /generated:relations -->

### Cameras

`camera` is one of these names or a map of angles. The side views stand a few degrees off square, so that the far arm and leg are not hidden
behind the near ones. As angles, azimuth 0 looks at the front of a figure without `yaw`, and a positive one walks toward its left.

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

<!-- generated:camera-fields -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `azimuth` | number, -360 to 360 | `0` |  |
| `elevation` | number, -90 to 90 | `0` |  |
| `roll` | number, -180 to 180 | `0` |  |

<!-- /generated:camera-fields -->

### Words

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

### Muscles

For `muscles.engaged` and `muscles.stretched`. The bare name means both sides, and `L` or `R` at the end only the figure's own left or
right: `quadricepsL`. A front leg that works while the back one is stretched is `engaged: [ quadricepsR ]` and `stretched: [ quadricepsL ]`.
One list names a muscle once: for both sides write the bare name and not `quadricepsL` and `quadricepsR`. Where one side is in both lists,
it is drawn as working. Mirroring swaps the letters.

<!-- generated:muscles -->

| Both sides | Left or right alone | Name | Latin | Region |
| --- | --- | --- | --- | --- |
| `deltoid` | `deltoidL`, `deltoidR` | Deltoid | musculus deltoideus | upper |
| `rotatorCuff` | `rotatorCuffL`, `rotatorCuffR` | Rotator cuff | musculi supraspinatus, infraspinatus, teres minor et subscapularis | upper |
| `biceps` | `bicepsL`, `bicepsR` | Biceps | musculus biceps brachii | upper |
| `triceps` | `tricepsL`, `tricepsR` | Triceps | musculus triceps brachii | upper |
| `forearmFlexors` | `forearmFlexorsL`, `forearmFlexorsR` | Forearm flexors | flexores antebrachii | upper |
| `pectoralis` | `pectoralisL`, `pectoralisR` | Chest | musculus pectoralis major | upper |
| `latissimus` | `latissimusL`, `latissimusR` | Lats | musculus latissimus dorsi | upper |
| `trapezius` | `trapeziusL`, `trapeziusR` | Trapezius | musculus trapezius | upper |
| `serratus` | `serratusL`, `serratusR` | Serratus | musculus serratus anterior | upper |
| `erectorSpinae` | `erectorSpinaeL`, `erectorSpinaeR` | Spinal erectors | musculus erector spinae | core |
| `rectusAbdominis` | lies in the middle | Abdominals | musculus rectus abdominis | core |
| `obliques` | `obliquesL`, `obliquesR` | Obliques | musculi obliqui abdominis | core |
| `gluteus` | `gluteusL`, `gluteusR` | Glutes | musculus gluteus maximus | lower |
| `hipFlexors` | `hipFlexorsL`, `hipFlexorsR` | Hip flexors | musculus iliopsoas | lower |
| `quadriceps` | `quadricepsL`, `quadricepsR` | Quadriceps | musculus quadriceps femoris | lower |
| `hamstrings` | `hamstringsL`, `hamstringsR` | Hamstrings | musculi ischiocrurales | lower |
| `adductors` | `adductorsL`, `adductorsR` | Adductors | musculi adductores | lower |
| `gastrocnemius` | `gastrocnemiusL`, `gastrocnemiusR` | Calves | musculus gastrocnemius | lower |
| `tibialisAnterior` | `tibialisAnteriorL`, `tibialisAnteriorR` | Front of shin | musculus tibialis anterior | lower |

<!-- /generated:muscles -->

### Props

Lengths are in body heights. `at` with two numbers is a place on the floor.

<!-- generated:props -->

| Type | Field | Takes | Default | Meaning |
| --- | --- | --- | --- | --- |
| `ground` | `y` | number, -100 to 100 | `0` |  |
| `ground` | `width` | number, 0.0001 to 14 | `1.6` | Across the round piece of floor that is shown. It always reaches beyond the figure. |
| `mat` | `at` | [number, -100 to 100; number, -100 to 100] | `[0,0]` | [x, z] position of the mat centre in the room. Floor furniture: it never follows the body. |
| `mat` | `y` | number, -100 to 100 | `0` |  |
| `mat` | `width` | number, 0.0001 to 14 | `0.38` | Across the practice direction, in stature units. |
| `mat` | `length` | number, 0.0001 to 14 | `1.35` | Along the practice direction. |
| `mat` | `thickness` | number, 0.0001 to 14 | `0.006` | A real mat is about a centimetre thick. |
| `mat` | `yaw` | number, -360 to 360 | `0` | Turn the mat; 90 lays its length along the figure's left-right axis. |
| `block` | `at` | a landmark | must be given | What it bears: this is on its upper face. The block never sinks into the floor. |
| `block` | `rotation` | number, -360 to 360 | `0` |  |
| `block` | `width` | number, 0.0001 to 14 | `0.22` |  |
| `block` | `height` | number, 0.0001 to 14 | `0.12` |  |
| `strap` | `from` | a landmark | must be given |  |
| `strap` | `to` | a landmark | must be given |  |
| `strap` | `sag` | number, -14 to 14 | `0.02` |  |
| `wall` | `at` | [number, -100 to 100; number, -100 to 100] | `[0,-0.9]` | [x, z] world position of a point on the floor that it goes through. |
| `wall` | `yaw` | number, -360 to 360 | `0` | Where its face looks: 0 is the way the practice faces, 90 is +x. |
| `bolster` | `at` | [number, -100 to 100; number, -100 to 100] | `[0,0]` | [x, z] world position of its middle. |
| `bolster` | `y` | number, 0 to 100 | `0` | Height of its underside: 0 is the floor, more when it lies on something. |
| `bolster` | `yaw` | number, -360 to 360 | `0` | Turn it about the vertical; at 0 it looks the way the practice faces. |
| `bolster` | `length` | number, 0.0001 to 14 | `0.4` | Along the practice direction. |
| `bolster` | `diameter` | number, 0.0001 to 14 | `0.13` |  |
| `chair` | `at` | [number, -100 to 100; number, -100 to 100] | `[0,0]` | [x, z] world position of its middle. |
| `chair` | `y` | number, 0 to 100 | `0` | Height of its underside: 0 is the floor, more when it lies on something. |
| `chair` | `yaw` | number, -360 to 360 | `0` | Turn it about the vertical; at 0 it looks the way the practice faces. |
| `chair` | `width` | number, 0.0001 to 14 | `0.28` |  |
| `chair` | `depth` | number, 0.0001 to 14 | `0.28` | From the back to the front edge of the seat. |
| `chair` | `seatHeight` | number, 0.0001 to 14 | `0.25` | From the feet of the chair to the top of its seat. |
| `chair` | `backHeight` | number, 0.0001 to 14 | `0.21` | How far the back rises above the seat. |
| `blanket` | `at` | [number, -100 to 100; number, -100 to 100] | `[0,0]` | [x, z] world position of its middle. |
| `blanket` | `y` | number, 0 to 100 | `0` | Height of its underside: 0 is the floor, more when it lies on something. |
| `blanket` | `yaw` | number, -360 to 360 | `0` | Turn it about the vertical; at 0 it looks the way the practice faces. |
| `blanket` | `width` | number, 0.0001 to 14 | `0.45` | Across the practice direction, folded. |
| `blanket` | `length` | number, 0.0001 to 14 | `0.3` | Along the practice direction, folded. |
| `blanket` | `thickness` | number, 0.0001 to 14 | `0.02` | Of all layers together. |

<!-- /generated:props -->

### Annotations

Marks on the picture, in the list `annotations`.

<!-- generated:annotations -->

| Type | Field | Takes | Default | Meaning |
| --- | --- | --- | --- | --- |
| `angle` | `at` | a landmark | must be given |  |
| `angle` | `from` | a landmark | must be given |  |
| `angle` | `to` | a landmark | must be given |  |
| `angle` | `radius` | number, 0.0001 to 14 | `0.06` |  |
| `angle` | `label` | text | none |  |
| `angle` | `color` | text | none |  |
| `line` | `from` | a landmark | must be given |  |
| `line` | `to` | a landmark | must be given |  |
| `line` | `dashed` | true or false | `true` |  |
| `line` | `extend` | number, 0 to 14 | `0` | Extend the line past both ends, in stature units. |
| `line` | `label` | text | none |  |
| `line` | `color` | text | none |  |
| `plumb` | `at` | a landmark | must be given |  |
| `plumb` | `dashed` | true or false | `true` |  |
| `plumb` | `label` | text | none |  |
| `plumb` | `color` | text | none |  |
| `arrow` | `from` | a landmark | must be given |  |
| `arrow` | `to` | a landmark | must be given |  |
| `arrow` | `curve` | number, -14 to 14 | `0` | Bow the arrow sideways; negative curves the other way. |
| `arrow` | `label` | text | none |  |
| `arrow` | `color` | text | none |  |
| `label` | `at` | a landmark | must be given |  |
| `label` | `text` | text | must be given |  |
| `label` | `offset` | [number, -14 to 14; number, -14 to 14] | `[0.08,0.04]` |  |
| `label` | `label` | text | none |  |
| `label` | `color` | text | none |  |
| `point` | `at` | a landmark | must be given |  |
| `point` | `label` | text | none |  |
| `point` | `color` | text | none |  |

<!-- /generated:annotations -->

### Styles

For `--style` and for sheets.

<!-- generated:styles -->

| Style | Name | Default |
| --- | --- | --- |
| `stick` | Hand-drawn | yes |
| `blueprint` | Ruled |  |
| `outline` | Outline |  |
| `solid` | Solid |  |
| `anatomy` | Anatomy |  |

<!-- /generated:styles -->

### Tags

`tags` may hold any words. The bundled poses use these:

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

### Practice sheets

A sheet puts poses on paper; [section 11](spec/format-v4.md#11-the-sheet) of the format says how one is written, and `asanakit sheet --spec`
prints it. Its paper, the settings under `print` and the switches under `print.show`:

<!-- generated:papers -->

| `paper` | Width in mm | Height in mm |
| --- | --- | --- |
| `a4` | 210 | 297 |
| `letter` | 215.9 | 279.4 |

<!-- /generated:papers -->

<!-- generated:print-settings -->

| Field | Takes | Default | Meaning |
| --- | --- | --- | --- |
| `paper` | one of `a4`, `letter` | `"a4"` |  |
| `orientation` | one of `portrait`, `landscape` | `"portrait"` |  |
| `columns` | whole number, 1 to 8 or a map of `pages` | `4` | Figures in a row: a number, or as many as it takes to keep to a number of pages. |
| `style` | one of `stick`, `blueprint`, `outline`, `solid`, `anatomy` | `"stick"` |  |
| `show` | a map of `sanskrit`, `breath`, `numbers`, `cues`, `notes`, `count`, `side` | `{}` |  |

<!-- /generated:print-settings -->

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
