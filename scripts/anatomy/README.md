# The measure for the muscles

`npm run anatomy` says how far each muscle of `packages/engine/src/anatomy/muscles.ts` is from the same one of an open anatomical
model. `tests/library/muscle-places.test.ts` fails when one leaves the limits of `limits.ts`, or is back inside them and still on
the list of those that are not.

## The model

"BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"
(https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html). Changed: of its meshes only measured numbers are here, in
`model.json`. The meshes are not in this repository.

Latissimus dorsi, rectus abdominis and the internal oblique are not in BodyParts3D. They were measured on the shapes of Z-Anatomy, by way of
Ecorche (https://github.com/Charleeh/ecorche, CC BY-SA 4.0), and so was which part of a muscle is tendon. Of these three, and of the obliques as a whole,
`model.json` has single measures and no map, because a map is a coarse shape and that licence would go along with it.

## How it is measured

Round a bone lie cells of 0.025 of its length by 6 degrees: 0 is the front, 90 the outer side, 180 the back, -90 the inner side.
Joint centres come from the bones of the model. A limb is centred in its flesh at each level, the trunk is an ellipse with the half
axes of the body at that height. On the trunk lengths are counted in our bones from the hips: 1 is the waist, 2 the lower ribs, 3 the
line of the shoulders. A muscle is where it is the outermost one; the four that others cover (`deep` in the file) are where they are at any depth. Tendon is left out.
The hip flexors are where one sees them from the front, because round the middle of the body they lie behind, in the pelvis and beside the spine.
Gluteus and hip flexors go on from the trunk to the thigh, and on each of the two they are measured up to the line of the hips.

It begins and ends where it is a quarter as wide as at its widest. Its width is the median over the middle half of its way. The limits
compare widths in degrees: our trunk is more slender than that of the model, and a muscle on it as well.

A median says nothing of the shape, so both edges are compared as well, in every tenth of the way of the model: each at most 12 degrees,
two cells, from that of the model. A muscle may not be drawn narrow where it is broad. Not compared is a level at which the model goes farther round a limb
than 258 degrees, 24 more than ours can: that is the first four tenths of the deltoid, on top of the shoulder, where our arm is grown to the trunk. The muscles without a map have no levels in the
repository; they are compared at home.

Over the rectus abdominis the obliques are a sheath of tendon. There they do not count, though they are the outermost.

It is one man. It gives a place, not a range between people. The whole trial, with the licences of ten models, is in
`docs/roadmap/research-2027-01/anatomy.md`.

## Measure again

Needed when the rig gets other bones, or for another model. Python 3 with numpy and scipy. DATA is an empty folder outside the repository.

```
python3 -I -B scripts/anatomy/model/fetch_model.py DATA
python3 -I -B scripts/anatomy/model/measure_model.py DATA scripts/anatomy/model.json
```

With `whole` at the end the file has the map of every muscle: for `npm run anatomy -- FILE` at home, never for the repository.
It also says of every two muscles in how many places both are, and in how many the first is the outer one (`layers`).
