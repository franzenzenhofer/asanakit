/** How far each of our muscles is from the same one of the anatomical model. */
import type { MuscleId } from '@franzenzenhofer/asanakit-engine';
import { type Level, levelsOf, onSkin } from './levels.js';
import type { Cells, Grid, Model, Part, Place, PlaceInModel } from './model.js';
import { type OurPlace, ourPlaces, turnBetween } from './ours.js';

/** Ours less the model. */
export interface Difference {
  readonly begins: number;
  readonly ends: number;
  /** In shares of the width in the model. */
  readonly width: number;
  /** In degrees, positive toward the outer side on the front of a limb. */
  readonly middle: number;
}

export interface Overlap {
  /** The share of our muscle that lies on the same one of the model. */
  readonly onIt: number;
  /** The share of the muscle of the model that ours covers. */
  readonly covers: number;
}

export interface Comparison {
  readonly id: MuscleId;
  readonly part: Part;
  readonly isDeep: boolean;
  readonly ours: Place;
  readonly model: Place;
  readonly error: Difference;
  /** Missing where the cells of the model are. */
  readonly overlap?: Overlap;
  /** The edges of both, tenth by tenth of the way. Missing where the cells of the model are. */
  readonly levels?: readonly Level[];
}

const count = (cells: Cells): number => cells.flat().filter(Boolean).length;

const overlapOf = (ours: Cells, model: Cells): Overlap => {
  const both = count(ours.map((row, i) => row.map((is, j) => is && model[i]?.[j] === true)));
  return { onIt: both / count(ours), covers: both / count(model) };
};

const errorOf = (ours: Place, model: Place): Difference => ({
  begins: ours.begins - model.begins,
  ends: ours.ends - model.ends,
  width: ours.width / model.width - 1,
  middle: turnBetween(ours.middle, model.middle),
});

const compared = (ours: OurPlace, model: PlaceInModel, { deep }: Model, grid: Grid): Comparison => ({
  id: ours.id, part: ours.part, isDeep: deep.includes(ours.id), ours, model, error: errorOf(ours, model),
  ...(model.cells === undefined ? {} : {
    overlap: overlapOf(ours.cells, model.cells),
    levels: levelsOf(ours.cells, model.cells, [onSkin(model.begins, ours.part), onSkin(model.ends, ours.part)], grid),
  }),
});

export const compareAll = (model: Model): Comparison[] => {
  const partOf = (part: Part): Grid & { readonly muscles: Readonly<Partial<Record<MuscleId, PlaceInModel>>> } => {
    const found = model.parts[part];
    if (found === undefined) throw new Error(`The model is not measured on ${part}`);
    return found;
  };
  return ourPlaces(partOf).map((ours) => {
    const place = partOf(ours.part).muscles[ours.id];
    if (place === undefined) throw new Error(`The model has no ${ours.id} on ${ours.part}`);
    return compared(ours, place, model, partOf(ours.part));
  });
};
