# @franzenzenhofer/asanakit-library

The yoga asanas and practice sheets of [asanakit](https://github.com/franzenzenhofer/asanakit#readme) as data: 182 asanas and eight sheets, among
them Sun Salutation A and B and the Ashtanga Primary Series. It is text and depends on nothing. The
[engine](https://www.npmjs.com/package/@franzenzenhofer/asanakit-engine) reads and draws it.

In Node it needs version 22.13 or later.

```bash
npm install @franzenzenhofer/asanakit-library @franzenzenhofer/asanakit-engine
```

```js
// warriors.mjs: run it with `node warriors.mjs`
import { writeFile } from 'node:fs/promises';
import { buildWholeLibrary, renderSvg, searchPoses } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';

const { poses } = buildWholeLibrary(files, 'the asanakit library');

for (const pose of searchPoses('virabhadrasana', [...poses.values()])) {
  console.log(pose.id, pose.name);
  await writeFile(`${pose.id}.svg`, renderSvg(pose, { title: true }));
}
```

What is in it:

- `files`: every file with its path and its text. The same in a browser and in Node.
- `@franzenzenhofer/asanakit-library/poses/*`: the YAML files themselves.
- `getRevision(hash)` of `@franzenzenhofer/asanakit-library/node`: an earlier version of an asana by its content hash, so a sheet that was
  made with it stays as it was. Every version that was published in the present format is kept.

In the repository: [a picture of every asana](https://github.com/franzenzenhofer/asanakit/tree/main/docs/library/families),
[the source of each name](https://github.com/franzenzenhofer/asanakit/blob/main/docs/library/references.md) and
[the rules of the library](https://github.com/franzenzenhofer/asanakit/blob/main/docs/library/README.md).

## Licence

MIT
