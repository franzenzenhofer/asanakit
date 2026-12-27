# The 3D outputs

- `src/scene.ts` makes the three.js scene from a skeleton and a style, for the model files and the viewer alike. It has no measure and no
  colour of its own: `figureSolids`, `muscleSheets` and `propShapes` of the engine say what is there.
- `src/gltf.ts` writes GLB and glTF. In Node take `@franzenzenhofer/asanakit-three/node`, which adds the file reader that only browsers have.
- `src/viewer.ts` is the one interactive viewer, for the offline page and for the Studio. It needs WebGL, so what can be calculated is in
  `src/viewer/`, where Node tests it.
- `src/html.ts` writes the offline pages. The caller hands in the text of the viewer script, because this package reads no files.
- That script is made from `viewer-src/main.ts` by `npm run bundle -w packages/three`. `asanakit view` and `asanakit html` need it, so run
  this again when you change the viewer and want to see it there.
- three.js is pinned exactly, because it breaks its API between small versions, and no other package imports it.
