/**
 * The program of somebody who installed `@franzenzenhofer/asanakit` from npm: the example of the README.
 * `npm run check:packages` compiles and runs it where nothing but the packed packages is installed.
 */
import {
  buildViewerHtml,
  bundledLibrary,
  contentHash,
  exportGlb,
  parsePose,
  type PoseSpec,
  readFontFile,
  readViewerBundle,
  renderPng,
  renderSvg,
  type Skeleton,
  solvePose,
  svgToPdf,
  validatePose,
} from '@franzenzenhofer/asanakit';
import { settlePose } from '@franzenzenhofer/asanakit/physics';
import { getRevision } from '@franzenzenhofer/asanakit-library/node';

const pose: PoseSpec = parsePose('asanakit: 3\nkind: pose\nid: tadasana\nname: Mountain\n', 'tadasana.pose.yaml');
const skeleton: Skeleton = solvePose(pose);

const svg: string = renderSvg(pose, { style: 'anatomy', camera: 'three-quarter', title: true });
const png: Uint8Array = renderPng(svg, { width: 300 });
const pdf: Uint8Array = await svgToPdf([svg], { title: pose.name, readFont: readFontFile });
const glb: Uint8Array = await exportGlb(skeleton);
const page: string = buildViewerHtml(skeleton, {
  bundle: await readViewerBundle(),
  title: pose.name,
  camera: { azimuth: 30, elevation: 15, roll: 0 },
});
const settled: string = renderSvg(pose, { skeleton: await settlePose(pose) });

const sizes = { svg: svg.length, png: png.length, pdf: pdf.length, glb: glb.length, page: page.length, settled: settled.length };
if (Object.values(sizes).includes(0)) throw new Error(`An output is empty: ${JSON.stringify(sizes)}`);

// A sheet that was made with one of today's poses must get it back by its hash, also from a later release.
const { poses } = bundledLibrary();
for (const bundled of poses.values()) {
  const hash = await contentHash(bundled);
  if (await contentHash(parsePose(await getRevision(hash))) !== hash) throw new Error(`The version ${hash} of ${bundled.id} is another pose`);
}
console.log(`${poses.size} poses, each found by its hash, ${validatePose(pose).length} issues in ${pose.id}, ${JSON.stringify(sizes)}`);
