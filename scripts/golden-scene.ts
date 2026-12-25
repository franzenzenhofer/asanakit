/**
 * A GLB as text that is the same on every machine.
 *
 * The bytes of a GLB differ between processors: mesh coordinates are written
 * unrounded, so a sine that is 1e-17 here and 0 there changes the file while the
 * scene is the same. This reads the finished file back, with every mesh value it
 * holds, and rounds the numbers. The exporter's own version string is left out:
 * a new three.js that writes the same scene is no change.
 */
/** A hundredth of a millimetre on a real body. */
const SCENE_STEPS = 1e5;

/** Snapped to first, so that a value halfway between two steps rounds the same way everywhere. */
const FINE_STEPS = 1e9;

const CHUNK_HEADER = 8;
const FILE_HEADER = 12;

/** The component types three.js writes, by their glTF code. */
const COMPONENT_ARRAYS = {
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
} as const;

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as const;

interface Accessor {
  readonly bufferView: number;
  readonly byteOffset?: number;
  readonly componentType: keyof typeof COMPONENT_ARRAYS;
  readonly count: number;
  readonly type: keyof typeof COMPONENTS;
}

interface Node {
  readonly matrix?: readonly number[] | undefined;
}

interface Document {
  readonly nodes: readonly Node[];
  readonly asset: Readonly<Record<string, unknown>>;
  readonly accessors: readonly Accessor[];
  readonly bufferViews: readonly { readonly byteOffset?: number; readonly byteStride?: number }[];
}

/** On a grid of so many steps for each unit. Adding zero makes a negative zero positive. */
const snap = (value: number, stepsPerUnit: number): number => Math.round(value * stepsPerUnit) / stepsPerUnit + 0;

const rounded = (value: number): number => snap(snap(value, FINE_STEPS), SCENE_STEPS);

const IDENTITY = '1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1';

/**
 * three.js leaves the matrix out when it is exactly the identity, which one last
 * bit decides for a joint at the origin. Rounded first, both forms are one.
 */
const withoutIdentity = (node: Node): Node =>
  node.matrix?.map(rounded).join(' ') === IDENTITY ? { ...node, matrix: undefined } : node;

/** The JSON chunk comes first, the binary chunk second. */
const chunksOf = (glb: Uint8Array<ArrayBuffer>): { json: string; binary: ArrayBuffer } => {
  const jsonLength = new DataView(glb.buffer, glb.byteOffset).getUint32(FILE_HEADER, true);
  const jsonStart = FILE_HEADER + CHUNK_HEADER;
  const jsonEnd = jsonStart + jsonLength;
  return {
    json: new TextDecoder().decode(glb.slice(jsonStart, jsonEnd)),
    binary: glb.slice(jsonEnd + CHUNK_HEADER).buffer,
  };
};

const valuesOf = (accessor: Accessor, document: Document, binary: ArrayBuffer): number[] => {
  const view = document.bufferViews[accessor.bufferView];
  const Values = COMPONENT_ARRAYS[accessor.componentType];
  const width = COMPONENTS[accessor.type];
  if (view === undefined || Values === undefined || width === undefined) {
    throw new Error(`Cannot read glTF accessor ${JSON.stringify(accessor)}`);
  }
  const packed = Values.BYTES_PER_ELEMENT * width;
  if ((view.byteStride ?? packed) !== packed) throw new Error('Cannot read interleaved glTF buffers');
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  return Array.from(new Values(binary, start, accessor.count * width), rounded);
};

/** Nodes, materials and accessors, then one line of values per accessor. */
export const sceneText = (glb: Uint8Array<ArrayBuffer>): string => {
  const { json, binary } = chunksOf(glb);
  const document = JSON.parse(json) as Document;
  const structure = JSON.stringify(
    { ...document, asset: { ...document.asset, generator: undefined }, nodes: document.nodes.map(withoutIdentity) },
    (_key, value: unknown) => (typeof value === 'number' ? rounded(value) : value),
    1,
  );
  const values = document.accessors.map(
    (accessor, i) => `accessor ${i}: ${valuesOf(accessor, document, binary).join(' ')}`,
  );
  return `${structure}\n${values.join('\n')}\n`;
};
