/**
 * What the viewer looks at: the ground, the light and one figure, on the background of its style. It needs no WebGL and
 * no page. A renderer holds every geometry and material it has drawn until that is disposed, so whatever leaves the stage
 * is disposed here.
 */
import {
  AmbientLight,
  type BufferGeometry,
  Color,
  DirectionalLight,
  GridHelper,
  type Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Scene,
} from 'three';
import { type BoneId, setOnFloor, type Skeleton } from '@franzenzenhofer/asanakit-engine';
import { buildPlacedFigure, styleOf } from '../scene.js';
import type { FigureSceneOptions } from '../scene-options.js';
import { pickTarget } from './pick.js';

export interface ShownFigure {
  /** As it stands in the room, where a finger takes hold of it. */
  readonly skeleton: Skeleton;
  readonly figure: Group;
  /** How much higher that is than it was given: a body is thicker than its joints. */
  readonly lift: number;
}

export interface Stage {
  readonly scene: Scene;
  /** Put this figure in the place of the one before. */
  readonly show: (skeleton: Skeleton, options: FigureSceneOptions) => void;
  /** Colour one bone and the joint at its end; null for none. It stays when the figure is replaced. */
  readonly highlight: (bone: BoneId | null) => void;
  /** What is on the stage, once there is something. */
  readonly shown: () => ShownFigure | null;
  /** Say that the scene has been drawn: only now the figures that left it are disposed. */
  readonly drawn: () => void;
  readonly dispose: () => void;
}

const HIGHLIGHT = '#3b49b4';

/** Metres, about: a figure is one unit tall. */
const GROUND = { size: 4, cells: 40, axis: '#d0d0d0', line: '#e8e8e8' } as const;

const light = (intensity: number, [x, y, z]: readonly [number, number, number]): DirectionalLight => {
  const lamp = new DirectionalLight('#ffffff', intensity);
  lamp.position.set(x, y, z);
  return lamp;
};

const emptyRoom = (): Scene => {
  const scene = new Scene();
  const ground = new GridHelper(GROUND.size, GROUND.cells, GROUND.axis, GROUND.line);
  // The top of a mat is at 0 and a usual one is 0.006 thick. The lines lie below it, or they would cut through it.
  ground.position.y = -0.008;
  scene.add(ground, new AmbientLight('#ffffff', 1.9));
  // The second lamp stands behind the figure: it can be turned, and its back needs a shape too.
  scene.add(light(1.6, [1.5, 2.5, 2]), light(0.5, [-2, 1, -1.5]));
  return scene;
};

/** Everything below `root` that a renderer would load. */
const disposeAll = (root: Object3D): void => {
  root.traverse((object) => {
    const { geometry, material } = object as { geometry?: BufferGeometry; material?: Material | Material[] };
    geometry?.dispose();
    for (const each of [material ?? []].flat()) each.dispose();
  });
};

/** The invisible spheres around the joints stay invisible. The outline and the shade of the head show where it looks. */
const canLight = (object: Object3D): object is Mesh =>
  object instanceof Mesh && !object.name.startsWith('grab:') && !['rim', 'head:rim', 'head:occiput'].includes(object.name);

/** Lends the meshes of one bone the colour of the highlight, and gives them their own back. */
interface Highlighter {
  readonly light: (figure: Group, bone: BoneId) => void;
  readonly unlight: () => void;
  readonly dispose: () => void;
}

const createHighlighter = (): Highlighter => {
  const lit = new MeshStandardMaterial({ color: HIGHLIGHT, emissive: HIGHLIGHT, emissiveIntensity: 0.3, roughness: 0.65 });
  const ownMaterials = new Map<Mesh, Mesh['material']>();

  const light = (figure: Group, bone: BoneId): void => {
    figure.traverse((object) => {
      if (!canLight(object) || pickTarget(object)?.bone !== bone) return;
      ownMaterials.set(object, object.material);
      object.material = lit;
    });
  };

  const unlight = (): void => {
    for (const [mesh, material] of ownMaterials) mesh.material = material;
    ownMaterials.clear();
  };

  return { light, unlight, dispose: () => lit.dispose() };
};

/** The figures that have left the stage and are still to be disposed. */
interface Leaving {
  readonly take: (figure: Group) => void;
  readonly disposeThem: () => void;
}

/**
 * Figures share their compiled shaders. Were the old one disposed before the new one is drawn, the renderer
 * would drop the shaders and compile them again, with every movement of a finger.
 */
const createLeaving = (): Leaving => {
  let figures: Group[] = [];
  return {
    take: (figure): void => {
      figure.removeFromParent();
      figures.push(figure);
    },
    disposeThem: (): void => {
      figures.forEach(disposeAll);
      figures = [];
    },
  };
};

export const createStage = (): Stage => {
  const scene = emptyRoom();
  const highlighter = createHighlighter();
  const leaving = createLeaving();
  let shown: ShownFigure | null = null;
  let highlighted: BoneId | null = null;

  const highlight = (bone: BoneId | null): void => {
    highlighter.unlight();
    highlighted = bone;
    if (shown !== null && bone !== null) highlighter.light(shown.figure, bone);
  };

  const show = (skeleton: Skeleton, options: FigureSceneOptions): void => {
    highlighter.unlight();
    if (shown !== null) leaving.take(shown.figure);
    const placed = setOnFloor(skeleton, styleOf(options));
    const figure = buildPlacedFigure(placed, options);
    scene.background = new Color(styleOf(options).background);
    // A finger may land on it before it is drawn.
    figure.updateMatrixWorld(true);
    scene.add(figure);
    shown = { skeleton: placed, figure, lift: placed.landmarks.hipCenter[1] - skeleton.landmarks.hipCenter[1] };
    highlight(highlighted);
  };

  const dispose = (): void => {
    highlighter.unlight();
    leaving.disposeThem();
    disposeAll(scene);
    highlighter.dispose();
  };

  return { scene, show, highlight, dispose, drawn: leaving.disposeThem, shown: () => shown };
};
