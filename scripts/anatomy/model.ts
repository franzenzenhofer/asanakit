/**
 * The anatomical model our muscles are measured against, as the numbers in `model.json`. `model/measure_model.py` writes them
 * from BodyParts3D; the meshes themselves are not in this repository.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { BoneId, MuscleId } from '@franzenzenhofer/asanakit-engine';

/** A part of the body that carries muscles. The model is measured on its left side. */
export type Part = BoneId | 'torso';

/** Where a muscle lies round its bone. `begins` and `ends` are shares of the bone, on the trunk counted in bones from the hips. */
export interface Place {
  readonly begins: number;
  readonly ends: number;
  /** In degrees: 0 is the front, 90 the outer side, 180 the back, -90 the inner side. */
  readonly middle: number;
  /** In lengths of the bone, on the trunk in those of the way from hip to shoulder. */
  readonly width: number;
  /** The same round the bone, in degrees. */
  readonly degrees: number;
}

/** What of the cells round a bone something takes up, row by row along the bone. */
export type Cells = readonly (readonly boolean[])[];

export interface PlaceInModel extends Place {
  /** Missing where a muscle of the model has a licence under which its shape may not be handed on. */
  readonly cells?: Cells;
}

export interface Grid {
  /** Where the first row begins, in the measure of `begins`. */
  readonly first: number;
  readonly rows: number;
  /** The size of a cell: along the bone, and round it in degrees. */
  readonly along: number;
  readonly round: number;
}

export interface PartOfModel extends Grid {
  readonly muscles: Readonly<Partial<Record<MuscleId, PlaceInModel>>>;
}

export interface Model {
  readonly credit: string;
  /** Muscles that others cover. They are measured at any depth, the others where nothing lies over them. */
  readonly deep: readonly MuscleId[];
  readonly parts: Readonly<Partial<Record<Part, PartOfModel>>>;
}

interface Written {
  readonly credit: string;
  readonly along: number;
  readonly round: number;
  readonly deep: readonly MuscleId[];
  readonly parts: Readonly<Record<string, {
    readonly first: number;
    readonly rows: number;
    readonly muscles: Readonly<Record<string, Place & { readonly cells?: string }>>;
  }>>;
}

/** "3-5 9-9|" are two rows: one with two runs of cells, and one without any. */
const cellsIn = (text: string, columns: number): Cells => text.split('|').map((row) => {
  const runs = row.split(' ').filter((run) => run !== '').map((run) => run.split('-').map(Number) as [number, number]);
  return Array.from({ length: columns }, (_, column) => runs.some(([from, to]) => column >= from && column <= to));
});

export const MODEL_FILE = fileURLToPath(new URL('model.json', import.meta.url));

export const readModel = (file = MODEL_FILE): Model => {
  const { credit, along, round, deep, parts } = JSON.parse(readFileSync(file, 'utf8')) as Written;
  const placeOf = ({ cells, ...place }: Written['parts'][string]['muscles'][string]): PlaceInModel =>
    (cells === undefined ? place : { ...place, cells: cellsIn(cells, 360 / round) });
  return {
    credit,
    deep,
    parts: Object.fromEntries(Object.entries(parts).map(([part, { first, rows, muscles }]) =>
      [part, { first, rows, along, round, muscles: Object.fromEntries(Object.entries(muscles).map(([id, place]) => [id, placeOf(place)])) }])),
  };
};
