"""Measure where the muscles of the anatomical model lie, in the coordinates of our muscle table, and write the numbers.

Round each bone lie cells of 0.025 of its length by 6 degrees. For each muscle of ours: in which of them it is the outermost one
(or, for one that others cover, in which it is there at any depth), and from that where it begins and ends, where its middle is
and how wide it is.

Some muscles are not in BodyParts3D and come from Z-Anatomy, by way of Ecorche (CC BY-SA 4.0). Of them only those single
measures are written and no cells, because a map of cells is a coarse shape. `whole` writes the cells too: for a look at home,
never for the repository.

Run: python3 -I -B measure_model.py <data folder> <model.json> [whole]
"""
from __future__ import annotations

import json
import re
import sys
from collections.abc import Callable
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

from anatomy_model import ONLY_IN_ECORCHE, OURS, Model, load, ours_of  # noqa: E402
from body_frames import ARM, Limb, Trunk, frames_of  # noqa: E402

ALONG, ROUND = 0.025, 6.0  # the size of a cell: share of a bone, degrees
SPANS = {"torso": (-0.6, 4.0), "thighL": (-0.3, 1.1), "shinL": (-0.1, 1.1), "upperArmL": (-0.3, 1.1), "forearmL": (-0.1, 1.1)}
DEEP = ("erectorSpinae", "rectusAbdominis", "hipFlexors", "rotatorCuff")
# It lies in the pelvis and beside the spine. Round the middle of the body that is behind, but it is drawn on the front, where one looks for it.
FROM_FRONT = ("hipFlexors",)
# These go on from the trunk to the thigh, and in asanakit each of the two carries them up to the line of the hips.
OVER_HIP = ("gluteus", "hipFlexors")
TRUNK_ONLY = re.compile(r"oblique|abdominis|spina|longissimus|iliocostalis")
# Of points: where along the bone, at which angle round it, how far from it.
Place = Callable[[np.ndarray], tuple[np.ndarray, np.ndarray, np.ndarray]]
CREDIT = "BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution 4.0 International"


def muscles_on(part: str, model: Model) -> dict[str, np.ndarray]:
    """What may lie there. In asanakit the deltoid is on the arm, and at rest the arm hangs beside the trunk."""
    left = {name: points for name, points in model.muscles.items() if points[:, 1].max() > 0.1}
    if part == "torso":
        return {name: points for name, points in left.items() if not ARM.search(name)}
    if part in ("upperArmL", "forearmL"):
        return {name: points for name, points in left.items() if ARM.search(name)}
    return {name: points for name, points in left.items() if not ARM.search(name) and not TRUNK_ONLY.search(name)}


def distances(muscles: dict[str, np.ndarray], place: Place, frame: Limb | Trunk, first: float, last: float) -> np.ndarray:
    """Muscle x along x round: how far its surface is from the bone, or -1 where it is not."""
    rows, columns = int(round((last - first) / ALONG)), int(360 / ROUND)
    far = np.full((len(muscles), rows, columns), -1.0)
    for layer, points in zip(far, muscles.values()):
        t, angle, distance = place(points)
        i, j = np.floor((t - first) / ALONG + 1e-9).astype(int), np.floor((angle + 180) / ROUND).astype(int) % columns
        ok = (i >= 0) & (i < rows) & (distance < (3 if isinstance(frame, Trunk) else 0.5 * frame.length))
        np.maximum.at(layer, (i[ok], j[ok]), distance[ok])
    return far


def extent(cells: np.ndarray, first: float) -> tuple[float, float]:
    """From where to where it is at least a quarter as wide as where it is widest. `cells.ts` has the same rule for ours."""
    wide = cells.sum(axis=1)
    rows = np.flatnonzero(wide >= max(wide.max() / 4, 1))
    return round(float(first + rows[0] * ALONG), 3), round(float(first + (rows[-1] + 1) * ALONG), 3)


def middle_of(cells: np.ndarray) -> float:
    angles = np.radians(-180 + (np.arange(cells.shape[1]) + 0.5) * ROUND)
    weight = cells.sum(axis=0)
    return round(float(np.degrees(np.arctan2((weight * np.sin(angles)).sum(), (weight * np.cos(angles)).sum()))), 1)


def middle_half(cells: np.ndarray) -> np.ndarray:
    rows = np.flatnonzero(cells.any(axis=1))
    return rows[len(rows) // 4 : len(rows) - len(rows) // 4]


def measures(cells: np.ndarray, far: np.ndarray, first: float, unit: np.ndarray) -> dict:
    """The widths are medians over the middle half of its way: the skin between its edges in lengths of the bone, and degrees."""
    begins, ends = extent(cells, first)
    rows = middle_half(cells)
    width = np.median([far[row][cells[row]].sum() * np.radians(ROUND) * unit[row] for row in rows])
    degrees = np.median(cells[rows].sum(axis=1)) * ROUND
    return {"begins": begins, "ends": ends, "middle": middle_of(cells), "width": round(float(width), 3), "degrees": float(degrees)}


def runs_of(cells: np.ndarray) -> str:
    """Row after row with | between them, each as the first and the last column of every run of cells."""
    rows = []
    for row in cells:
        steps = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(int), [0]])))
        rows.append(" ".join(f"{start}-{end - 1}" for start, end in zip(steps[::2], steps[1::2])))
    return "|".join(rows)


def units_of(frame: Limb | Trunk, rows: int, first: float) -> np.ndarray:
    """What turns a distance into lengths of the bone. On the trunk a distance counts half axes, and the length is from hip to shoulder."""
    if isinstance(frame, Limb):
        return np.full(rows, 1 / frame.length)
    heights = [frame.height(first + (i + 0.5) * ALONG) for i in range(rows)]
    axes = [(np.interp(y, frame.heights, frame.side) + np.interp(y, frame.heights, frame.depth)) / 2 for y in heights]
    return np.array(axes) / (frame.shoulder - frame.hip)


def cells_of(ours: str, names: list[str], far: np.ndarray) -> np.ndarray:
    """Where a muscle of ours lies in the model. Over the straight belly muscle the obliques are only its sheath, which is no flesh of theirs."""
    there = {each: (far[[k for k, name in enumerate(names) if ours_of(name) == each]] > 0).any(axis=0) for each in (ours, "rectusAbdominis")}
    if ours in DEEP:
        return there[ours]
    outermost = np.where(far.max(axis=0) > 0, far.argmax(axis=0), -1)
    seen = np.isin(outermost, [k for k, name in enumerate(names) if ours_of(name) == ours])
    return seen & ~there["rectusAbdominis"] if ours == "obliques" else seen


def layers_of(names: list[str], far: np.ndarray) -> list[dict]:
    """Of every two muscles of ours that lie over each other: in how many cells both are, and in how many of them the first is the upper one."""
    ids = [ours for ours, _ in OURS]
    reach = {ours: far[[k for k, name in enumerate(names) if ours_of(name) == ours]].max(axis=0, initial=-1) for ours in ids}
    found = []
    for i, one in enumerate(ids):
        for other in ids[i + 1 :]:
            both = (reach[one] > 0) & (reach[other] > 0)
            if both.any():
                found.append({"muscles": [one, other], "cells": int(both.sum()), "firstOver": int((both & (reach[one] > reach[other])).sum())})
    return found


def measure_part(part: str, model: Model, frame: Limb | Trunk, whole: bool) -> dict:
    first, last = SPANS[part]
    muscles = muscles_on(part, model)
    names, far = list(muscles), distances(muscles, frame.place, frame, first, last)
    from_front = distances(muscles, frame.seen_from_front, frame, first, last)
    found = {}
    for ours, _ in OURS:
        own = [k for k, name in enumerate(names) if ours_of(name) == ours]
        reach = from_front if ours in FROM_FRONT else far
        cells = cells_of(ours, names, reach)
        if ours in OVER_HIP:
            cells[: int(round(-first / ALONG))] = False
        if cells.any():
            found[ours] = measures(cells, reach[own].max(axis=0), first, units_of(frame, far.shape[1], first))
            if whole or not any(each in names[k] for k in own for each in ONLY_IN_ECORCHE):
                found[ours]["cells"] = runs_of(cells)
    layers = {"layers": layers_of(names, far)} if whole else {}
    return {"first": first, "rows": far.shape[1], "muscles": found, **layers}


def main(folder: Path, out: Path, whole: bool) -> None:
    model = load(folder)
    frames = frames_of(model)
    parts = {part: measure_part(part, model, frames[part], whole) for part in SPANS}
    names = {ours: [name for name in model.muscles if ours_of(name) == ours] for ours, _ in OURS}
    out.write_text(json.dumps({"credit": CREDIT, "along": ALONG, "round": ROUND, "deep": DEEP, "names": names, "parts": parts}, indent=1) + "\n")
    print(f"{out}: {sum(len(part['muscles']) for part in parts.values())} places")


main(Path(sys.argv[1]), Path(sys.argv[2]), "whole" in sys.argv)
