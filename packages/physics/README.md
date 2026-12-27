# @franzenzenhofer/asanakit-physics

Lets a figure of [asanakit](https://github.com/franzenzenhofer/asanakit#readme), which draws yoga asanas from data, come to rest on the floor.
The physics engine [Rapier](https://rapier.rs) lets it fall and tip over until it lies still. The joints stay exactly as they were written;
only the place and the direction of the whole body change.

You need it only for figures that shall settle. Without it a figure stands on its lowest point.

It needs [Node.js](https://nodejs.org) 22.13 or later.

```bash
npm install @franzenzenhofer/asanakit-physics @franzenzenhofer/asanakit-engine
```

```js
// settle.mjs: run it with `node settle.mjs`
import { writeFile } from 'node:fs/promises';
import { parsePose, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { settlePose } from '@franzenzenhofer/asanakit-physics';

const pose = parsePose(`
asanakit: 3
kind: pose
id: leaning
name: Leaning Back
camera: side
figure:
  root: { pitch: -40 }
  joints:
    thighL: { flex: 90 }
    thighR: { flex: 90 }
props:
  - type: mat
`);

await writeFile('as-written.svg', renderSvg(pose));
await writeFile('settled.svg', renderSvg(pose, { skeleton: await settlePose(pose) }));
```

`settleSkeleton` does the same for a skeleton that is solved already. Rapier and its WebAssembly are loaded when the first figure settles, not by
the import. On one machine the result is always the same; between two machines it may differ a little.

## Licence

MIT. Rapier is under the Apache License 2.0.
