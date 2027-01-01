import { libraryHash, poseText } from './store-documents.js';

/** Sheets and a variation as a Save meets them. For its tests, in Node and in a browser. */

/** A variation of the teacher, "Short stance", that is written whole. The knee says which version it is. */
export const stance = (knee: number): string => poseText('stance-k7q2m', 'Short stance', knee);

const entryOf = (text: string): string => `{ id: stance-k7q2m, name: Short stance, figure: { joints: { shinL: ${/shinL: (\d+)/.exec(text)?.[1] ?? ''} } } }`;

/** An own sheet with these steps. `stance` in a step is the variation, as this text has it, and every other id is one of the Library. */
export const daySheet = async (id: string, steps: readonly string[], carried = stance(10)): Promise<string> => {
  const used = [...new Set(steps.map((step) => /pose: ([\w-]+)/.exec(step)?.[1] ?? ''))];
  const poses = await Promise.all(used.map(async (pose) => (pose === 'stance-k7q2m' ? entryOf(carried) : `{ id: ${pose}, hash: '${await libraryHash(pose)}' }`)));
  return `# by hand\nasanakit: 4\nkind: sheet\nid: ${id}\nname: ${id}\nsections:\n  - name: One\n    steps:\n${steps.map((step) => `      - { ${step} }\n`).join('')}poses:\n${poses.map((pose) => `  - ${pose}\n`).join('')}`;
};

export const STANCE = 'pose: stance-k7q2m';
