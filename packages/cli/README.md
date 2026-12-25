# asanakit

**Programmatic stick-figure and body-posture visualization for yoga, in 2D and 3D.**

Describe a posture as data. Get a correct, deterministic illustration from any camera angle, an interactive
3D page that works offline, and a GLB model.

```bash
npx @franzenzenhofer/asanakit list                                      # the bundled poses
npx @franzenzenhofer/asanakit render navasana -o boat.svg --title       # or boat.png
npx @franzenzenhofer/asanakit render navasana --camera three-quarter -o boat.png
npx @franzenzenhofer/asanakit view navasana --open                      # orbit it in 3D
npx @franzenzenhofer/asanakit gltf navasana -o boat.glb
npx @franzenzenhofer/asanakit lint my.pose.yaml                         # can a real body do this?
```

The same install is the library for Node:

```ts
import { parsePose, renderSvg, validatePose } from '@franzenzenhofer/asanakit';
import { settlePose } from '@franzenzenhofer/asanakit/physics';
```

The guide to the pose format, the whole API and the pictures are in the
[repository](https://github.com/franzenzenhofer/asanakit#readme).

## Licence

MIT
