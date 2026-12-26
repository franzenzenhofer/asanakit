/** The work behind `view` and `html`: pages that carry the 3D viewer and need no network. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { distinctPoses, type PoseSpec, resolveCamera } from '@franzenzenhofer/asanakit-engine';
import { buildShowcaseHtml, buildViewerHtml } from '@franzenzenhofer/asanakit-three';
import { parseCamera, parseStyle } from './option-values.js';
import { chosenPoses, resolvePose, stepsOfSheet } from './resolve.js';
import { type SettleOption, skeletonFor } from './solve.js';
import { readViewerBundle } from './viewer-bundle.js';
import { writeOutput } from './write.js';

interface PageOptions extends SettleOption {
  readonly style: string;
  readonly open?: boolean;
  readonly lib?: string;
}

export interface ViewOptions extends PageOptions {
  readonly out?: string;
  readonly camera?: string;
}

export interface HtmlOptions extends PageOptions {
  readonly out: string;
  readonly all?: boolean;
  readonly sheet?: string;
  readonly title?: string;
}

/** Hands a file to the program the desktop opens it with, which goes on when this one ends. */
const openFile = async (path: string): Promise<void> => {
  const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
  const child = spawn(opener, [path], { detached: true, stdio: 'ignore' });
  try {
    await once(child, 'spawn');
  } catch (cause) {
    throw new Error(`--open: cannot start "${opener}" to show ${path}`, { cause });
  }
  child.unref();
};

const writePage = async (path: string, html: string, { open }: PageOptions): Promise<void> => {
  await writeOutput(path, html);
  if (open === true) await openFile(path);
};

/** Where `view` writes when nobody says it. */
export const viewerPath = (out: string | undefined, { id }: Pick<PoseSpec, 'id'>): string => out ?? `${id}.viewer.html`;

export const writeViewer = async (ref: string, options: ViewOptions): Promise<void> => {
  const asked = options.camera === undefined ? undefined : parseCamera(options.camera);
  const style = parseStyle(options.style);
  const pose = await resolvePose(ref, options.lib);
  const html = buildViewerHtml(await skeletonFor(pose, options), {
    bundle: await readViewerBundle(),
    style,
    title: pose.name,
    subtitle: pose.sanskrit,
    camera: resolveCamera(asked ?? pose.camera),
    engaged: pose.muscles.engaged,
    stretched: pose.muscles.stretched,
    props: pose.props,
  });
  await writePage(viewerPath(options.out, pose), html, options);
};

export const writeShowcase = async (refs: readonly string[], options: HtmlOptions): Promise<void> => {
  const style = parseStyle(options.style);
  const poses =
    options.sheet === undefined
      ? await chosenPoses(refs, options)
      : distinctPoses(await stepsOfSheet(options.sheet, options.lib));
  const entries = await Promise.all(poses.map(async (pose) => ({ pose, skeleton: await skeletonFor(pose, options) })));
  const title = options.title === undefined ? {} : { title: options.title };
  await writePage(options.out, buildShowcaseHtml(entries, { bundle: await readViewerBundle(), style, ...title }), options);
};
