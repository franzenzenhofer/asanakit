# @franzenzenhofer/asanakit-three

The 3D side of [asanakit](https://github.com/franzenzenhofer/asanakit#readme), which draws yoga asanas from data: a pose as a GLB or glTF
model, as an HTML page with a figure you can turn, or as a viewer in your own web page. It is built on [three.js](https://threejs.org).

In Node it needs version 22.13 or later.

```bash
npm install @franzenzenhofer/asanakit-three @franzenzenhofer/asanakit-engine
```

## A model

```js
// arms-up.mjs: run it with `node arms-up.mjs`
import { writeFile } from 'node:fs/promises';
import { parsePose, solvePose } from '@franzenzenhofer/asanakit-engine';
import { exportGlb } from '@franzenzenhofer/asanakit-three/node';

const pose = parsePose(`
asanakit: 3
kind: pose
id: arms-up
name: Arms Up
figure:
  joints:
    upperArmL: { flex: 170 }
    upperArmR: { flex: 170 }
`);

await writeFile('arms-up.glb', await exportGlb(solvePose(pose)));
```

In a browser take `exportGlb` from `@franzenzenhofer/asanakit-three`. The entry `/node` brings the `FileReader` that Node lacks.

## A viewer in your page

```js
// The page has an element <div id="figure" style="height: 400px"></div>. A bundler such as Vite resolves the names.
import { parsePose, resolveCamera, solvePose } from '@franzenzenhofer/asanakit-engine';
import { createViewer } from '@franzenzenhofer/asanakit-three/viewer';

const pose = parsePose('{ asanakit: 3, kind: pose, id: tadasana, name: Mountain }');
const viewer = createViewer(document.querySelector('#figure'), { camera: resolveCamera('three-quarter') });
viewer.show(solvePose(pose), { props: pose.props });
```

A finger or a mouse turns the figure. `viewer.dispose()` gives the graphics memory back.

`buildViewerHtml` and `buildShowcaseHtml` write whole pages that work offline. They need the text of
`@franzenzenhofer/asanakit-three/viewer.bundle.js`. The command `asanakit view` does all of that for you.

[Every exported name](https://github.com/franzenzenhofer/asanakit/blob/main/packages/three/api.md) with its signature is in the repository.

## Licence

MIT
