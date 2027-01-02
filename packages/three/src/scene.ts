/**
 * Skeleton -> three.js scene graph. One shared module builds the figure for
 * BOTH consumers: the GLB exporter running in Node and the interactive viewer
 * running in a browser. three's scene-graph math is pure JavaScript, so no
 * GPU or DOM is needed here.
 *
 * What the figure is made of, its measures and its colours are the engine's: `figureSolids` says it for a style, the
 * same style and the same body table a picture is drawn from.
 */
import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry } from 'three';
import {
  boneEndingAt,
  DEFAULT_STYLE_ID,
  figureSolids,
  type FigureSolid,
  LANDMARK_IDS,
  muscleSheets,
  setOnFloor,
  type Skeleton,
  type Style,
  STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { buildPropMeshes } from './props.js';
import type { FigureSceneOptions } from './scene-options.js';
import { type LinedSolid, rimMesh, shellsBeside } from './rim.js';
import { overOn } from './over-on.js';
import { sheetGeometry } from './sheet-geometry.js';
import { solidMesh } from './solid-mesh.js';

/**
 * A joint is caught over a much wider area than the limb is drawn, because a thing that looks right and a thing a finger
 * can hit are two different problems. So an invisible sphere sits over it and takes the hits.
 */
const GRAB_RADIUS = 0.055;

/** How far the shade lies over the back of the head, in statures: in one surface with it the two would flicker. */
const SHADE_LIFT = 0.0005;

/**
 * The trunk ends at a shoulder and a hip in a ball of the size the limb begins with. Two such meshes would cut through each
 * other in flecks, so the trunk is this much smaller, in statures: more than the flat faces of a limb lie inside its round.
 */
const UNDER_THE_LIMBS = 0.0015;

const TRUNK: ReadonlySet<string> = new Set<FigureSolid['part']>([
  'bone:pelvis', 'bone:spine', 'bone:thorax', 'bone:neck', 'bone:clavicleL', 'bone:clavicleR', 'bone:hipL', 'bone:hipR',
]);

export const styleOf = ({ style }: FigureSceneOptions): Style => style ?? STYLES[DEFAULT_STYLE_ID];

/**
 * Ink and paper have the colours they have on paper, whatever lamp shines on them: a white head stays white and its shade is
 * seen. The light only falls on a filled body, which has no line that would show its shape.
 */
const flat = (color: string): MeshBasicMaterial => new MeshBasicMaterial({ color });
const shaded = (color: string): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness: 0.65, metalness: 0 });

/** How the solids of a figure become meshes. */
interface Looks {
  readonly surface: (solid: FigureSolid) => Mesh;
  /** The line round it, in a style that has one there. */
  readonly rim: (solid: FigureSolid) => Mesh | null;
}

const looksOf = (solids: readonly FigureSolid[], { figure: { body } }: Style, scale: number): Looks => {
  const nameOf = ({ part }: FigureSolid): string => (TRUNK.has(part) ? 'trunk' : part);
  const inset = ({ part }: FigureSolid): number => (body !== 'line' && TRUNK.has(part) ? UNDER_THE_LIMBS * scale : 0);
  const lined = new Map(solids.flatMap((solid): [FigureSolid, LinedSolid][] => {
    const { outline } = solid;
    return outline === null ? [] : [[solid, { ...solid, outline: { ...outline, thickness: outline.thickness - inset(solid) } }]];
  }));
  const all = [...lined.values()];
  const beside = shellsBeside(new Map(all.map((solid) => [nameOf(solid), all.filter((other) => nameOf(other) === nameOf(solid))])));
  return {
    surface: (solid): Mesh => {
      const { ellipsoids, colour, outline } = solid;
      return solidMesh(ellipsoids, body === 'solid' && outline === null ? shaded(colour) : flat(colour), { margin: -inset(solid) });
    },
    rim: (solid): Mesh | null => {
      const line = lined.get(solid);
      return line === undefined ? null : rimMesh(line, flat(line.outline.colour), beside(nameOf(line), line));
    },
  };
};

/** The part of the figure that stands for one bone or one joint. Its meshes are called after what they are. */
const partGroup = (name: string, solids: readonly FigureSolid[], { surface, rim }: Looks): Group => {
  const group = new Group();
  group.name = name;
  const [kind, id] = name.split(':');
  const own = kind === 'bone' && id === 'head' ? 'head:skull' : 'solid';
  for (const each of solids) {
    const solid = surface(each);
    solid.name = own;
    group.add(solid);
    const line = rim(each);
    if (line === null) continue;
    line.name = own === 'solid' ? 'rim' : 'head:rim';
    group.add(line);
  }
  return group;
};

/**
 * The shade over the back of the head, which says where the figure looks: the half away from the face, as
 * see-through as on paper.
 */
const occiput = ({ ellipsoids }: FigureSolid, { shade, shadeOpacity }: Style['head'], scale: number): Mesh => {
  const look = flat(shade);
  look.transparent = true;
  look.opacity = shadeOpacity;
  const mesh = solidMesh(ellipsoids, look, { margin: SHADE_LIFT * scale, half: 'back' });
  mesh.name = 'head:occiput';
  return mesh;
};

const figureParts = (skeleton: Skeleton, style: Style): Group[] => {
  const solids = figureSolids(skeleton, style);
  const looks = looksOf(solids, style, skeleton.scale);
  return [...new Set(solids.map(({ part }) => part))].map((name) => {
    const own = solids.filter(({ part }) => part === name);
    const group = partGroup(name, own, looks);
    const [head] = own;
    if (name === 'bone:head' && head !== undefined) group.add(occiput(head, style.head, skeleton.scale));
    return group;
  });
};

/** The muscles of the pose on the skin. A finger goes through them to the bone they lie on. */
const musclesOn = (skeleton: Skeleton, style: Style, { engaged = [], stretched = [] }: FigureSceneOptions, trunk: readonly Mesh[]): Mesh[] =>
  muscleSheets(skeleton, style, { engaged: [...engaged], stretched: [...stretched] }, overOn(trunk)).map(({ id, colour, rows }) => {
    const mesh = new Mesh(sheetGeometry(rows), flat(colour));
    mesh.name = `muscle:${id}`;
    mesh.raycast = (): void => undefined;
    return mesh;
  });

/**
 * In the editor every joint has an invisible sphere over it that is easy to hit.
 * Only a landmark that ENDS a bone gets one: the others move nothing, and
 * offering to grab a thing that cannot move is a lie.
 */
const grabHandles = ({ landmarks, scale }: Skeleton): Mesh[] => {
  // Invisible, but not `visible: false`: three does not raycast what it will not draw, and these exist to be hit.
  const unseen = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const joints = LANDMARK_IDS.filter((id) => id !== 'headCenter' && id !== 'headTop' && boneEndingAt(id) !== null);
  return joints.map((id) => {
    const grab = new Mesh(new SphereGeometry(GRAB_RADIUS * scale, 10, 8), unseen);
    grab.name = `grab:${id}`;
    grab.position.set(...landmarks[id]);
    return grab;
  });
};

/**
 * The figure and its props as one group, y-up, about one unit tall. It is the solver's world, with one difference: the
 * figure lies on the floor and not in it (`setOnFloor`), so no back is under its mat.
 */
export const buildFigureScene = (skeleton: Skeleton, options: FigureSceneOptions = {}): Group =>
  buildPlacedFigure(setOnFloor(skeleton, styleOf(options)), options);

/** The same for a figure that `setOnFloor` has put in its place. One posed under the floor would rise a second time. */
export const buildPlacedFigure = (placed: Skeleton, options: FigureSceneOptions): Group => {
  const style = styleOf(options);
  const group = new Group();
  group.name = 'asanakit-figure';
  const parts = figureParts(placed, style);
  const trunk = parts.filter(({ name }) => TRUNK.has(name)).flatMap(({ children }) => children.filter((child): child is Mesh => child instanceof Mesh && child.name === 'solid'));
  group.add(...parts, ...musclesOn(placed, style, options, trunk));
  if (options.handles === true) group.add(...grabHandles(placed));
  const props = buildPropMeshes(options.props ?? [], placed, style);
  return props.length === 0 ? group : group.add(...props);
};
