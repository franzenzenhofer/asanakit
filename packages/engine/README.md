# @franzenzenhofer/asanakit-engine

The engine of [asanakit](https://github.com/franzenzenhofer/asanakit#readme), which draws yoga asanas from data. It reads a pose or a sheet,
says what is wrong with it, solves it to a 3D skeleton and draws that as SVG from any side. It is pure TypeScript, the same in a browser and
in Node.

Take it for a web page or a small program. In Node,
[`@franzenzenhofer/asanakit`](https://www.npmjs.com/package/@franzenzenhofer/asanakit) has all of it, and the command line, PNG, PDF and 3D too.

In Node it needs version 22.13 or later.

```bash
npm install @franzenzenhofer/asanakit-engine
```

```js
// boat.mjs: run it with `node boat.mjs > boat.svg`
import { parsePose, renderSvg, validatePose } from '@franzenzenhofer/asanakit-engine';

const pose = parsePose(`
asanakit: 4
kind: pose
id: my-boat
name: My Boat
camera: side
contact: [ hipCenter ]
figure:
  root: { pitch: -32 }
  joints:
    upperArmL: { flex: 58 }
    upperArmR: { flex: 58 }
    thighL: { flex: 118 }
    thighR: { flex: 118 }
props:
  - type: mat
`);

for (const { severity, message } of validatePose(pose)) console.error(severity, message);
console.log(renderSvg(pose, { style: 'outline', title: true }));
```

- [Every exported name](https://github.com/franzenzenhofer/asanakit/blob/main/packages/engine/api.md) with its signature
- [The format](https://github.com/franzenzenhofer/asanakit/blob/main/docs/spec/format-v4.md) of poses and sheets
- [How to write an asana](https://github.com/franzenzenhofer/asanakit/blob/main/docs/AUTHORING.md)

The SVG names the font Source Sans 3. Its files are in this package, for example
`@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Regular.ttf`: load them in your page, or the browser takes another font.

## Licence

MIT. The font is under the SIL Open Font License 1.1 (`fonts/LICENSE.md`), the pen comes from `perfect-freehand` (MIT, `licenses/`).
