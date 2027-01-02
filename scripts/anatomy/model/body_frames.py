"""The bones of asanakit, laid into the anatomical model: joint centres, and for each bone the coordinates the muscle table uses.

`t` runs along a bone from 0 to 1. `angle` runs round it in degrees: 0 is the front, 90 the outer side, 180 the back, -90 the
inner side. Round the trunk the angle is that of an ellipse with the half axes of the body at that height, as `trunkRing` has it.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field, replace

import numpy as np

from anatomy_model import Model, ours_of

# The lengths of pelvis, spine, thorax and neck in packages/engine/src/core/rig.ts.
TRUNK_BONES = (0.1, 0.09, 0.08, 0.06)
ARM = re.compile(r"deltoid|biceps brachii|triceps brachii|brachi|carpi|digitorum|pollicis|pronator|supinator|anconeus|palmaris|indicis")


# What makes the trunk wide. The shoulder blade and what hangs on it lie outside the rings that asanakit has there.
FLANK = re.compile(r"rib$|hip bone|vertebra|atlas|oblique|gluteus|serratus anterior|erector|splenius|scalenus|sternocleido|levator scapulae")

# The flesh of each limb, without what comes down from the trunk.
FLESH = {
    "thighL": r"vastus|rectus femoris|biceps femoris|semitend|semimem|adductor (longus|brevis|magnus)|gracilis|sartorius",
    "shinL": r"gastrocnemius|soleus|tibialis|fibularis|extensor digitorum longus|extensor hallucis longus|flexor digitorum longus",
    "upperArmL": r"biceps brachii|triceps brachii|brachialis|deltoid",
    "forearmL": r"carpi|brachioradialis|palmaris|digitorum superf|digitorum prof|left extensor digitorum$|anconeus|pronator teres",
}


@dataclass(frozen=True)
class Limb:
    start: np.ndarray
    end: np.ndarray
    outward: np.ndarray
    # Where the middle of the flesh is beside the line between the joints, at shares of the way: toward the outer side and the front.
    shares: np.ndarray = field(default_factory=lambda: np.array([0.0, 1.0]))
    beside: np.ndarray = field(default_factory=lambda: np.zeros((2, 2)))
    # Half the width of the flesh there, as it is seen from the front.
    half: np.ndarray = field(default_factory=lambda: np.ones(2))

    @property
    def length(self) -> float:
        return float(np.linalg.norm(self.end - self.start))

    def place(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Of each point: t, angle and distance from the bone."""
        down = (self.end - self.start) / self.length
        left = self.outward - down * (self.outward @ down)
        left /= np.linalg.norm(left)
        front = np.cross(left, -down)
        away = points - self.start
        t = away @ down / self.length
        x, z = (away @ axis - np.interp(t, self.shares, self.beside[:, i]) for i, axis in enumerate((left, front)))
        return t, np.degrees(np.arctan2(x, z)), np.hypot(x, z)

    def seen_from_front(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """The same of the place on the skin in front of each point."""
        t, angle, distance = self.place(points)
        half = np.interp(t, self.shares, self.half)
        return t, on_front(distance * np.sin(np.radians(angle)) / half), half


@dataclass(frozen=True)
class Trunk:
    """`t` counts bones from the hips as `Rung.along` does: 0 to 3 is the line of the shoulders, 4 the base of the head."""

    hip: float
    shoulder: float
    head: float
    heights: np.ndarray
    side: np.ndarray
    middle: np.ndarray
    depth: np.ndarray

    def along(self, y: np.ndarray) -> np.ndarray:
        joints = np.cumsum((0, *TRUNK_BONES))
        trunk = (y - self.hip) / (self.shoulder - self.hip) * joints[3]
        neck = joints[3] + (y - self.shoulder) / (self.head - self.shoulder) * TRUNK_BONES[3]
        at = np.where(y < self.shoulder, trunk, neck)
        inside = np.interp(at, joints, range(5))
        return np.where(at < 0, at / TRUNK_BONES[0], np.where(at > joints[4], 4 + (at - joints[4]) / 0.13, inside))

    def height(self, along: float) -> float:
        ys = np.linspace(self.hip - 0.1, self.head, 2000)
        return float(np.interp(along, self.along(ys), ys))

    def place(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        y = points[:, 1]
        side, middle, depth = (np.interp(y, self.heights, each) for each in (self.side, self.middle, self.depth))
        x, z = points[:, 0] / side, (points[:, 2] - middle) / depth
        return self.along(y), np.degrees(np.arctan2(x, z)), np.hypot(x, z)

    def seen_from_front(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """The same of the place on the skin in front of each point."""
        side = np.interp(points[:, 1], self.heights, self.side)
        return self.along(points[:, 1]), on_front(points[:, 0] / side), np.ones(len(points))


def on_front(share: np.ndarray) -> np.ndarray:
    """The angle on the front of a ring at a share of its half width."""
    return np.degrees(np.arcsin(np.clip(share, -1, 1)))


def ball(points: np.ndarray, guess: np.ndarray, reach: float) -> np.ndarray:
    """The centre of the sphere that fits a joint head, from a guess of its centre, by least squares on what lies on it."""
    centre, radius = guess, reach
    for band in (0.008, 0.005, 0.003, 0.002, 0.002, 0.002):
        near = points[np.abs(np.linalg.norm(points - centre, axis=1) - radius) < band]
        system = np.column_stack([2 * near, np.ones(len(near))])
        solved, *_ = np.linalg.lstsq(system, (near**2).sum(axis=1), rcond=None)
        centre, radius = solved[:3], float(np.sqrt(solved[3] + solved[:3] @ solved[:3]))
    return centre


def widest(points: np.ndarray, low: float, high: float) -> tuple[np.ndarray, np.ndarray]:
    """The inner and the outer end of a bone between two shares of its height."""
    y = points[:, 1]
    bottom, top = y.min(), y.max()
    part = points[(y >= bottom + low * (top - bottom)) & (y <= bottom + high * (top - bottom))]
    return part[part[:, 0].argmin()], part[part[:, 0].argmax()]


def frames_of(model: Model) -> dict[str, Limb | Trunk]:
    bones = model.bones
    femur, humerus = bones["left femur"], bones["left humerus"]
    inner = femur[femur[:, 0].argmin()] if femur[femur[:, 0].argmin()][1] > 0.7 else femur[femur[:, 1] > 0.8][femur[femur[:, 1] > 0.8][:, 0].argmin()]
    hip = ball(femur, inner + [0.023, 0, 0], 0.024)
    top = humerus[humerus[:, 1] > humerus[:, 1].max() - 0.04]
    shoulder = ball(top, top[top[:, 0].argmin()] + [0.023, 0, 0], 0.024)
    knee_in, knee_out = widest(femur, 0.0, 0.12)
    elbow_in, elbow_out = widest(humerus, 0.0, 0.12)
    wrist_in, wrist_out = (bones[name][bones[name][:, 1] < bones[name][:, 1].min() + 0.015].mean(axis=0) for name in ("left ulna", "left radius"))
    ankle = (widest(bones["left tibia"], 0, 0.06)[0] + widest(bones["left fibula"], 0, 0.08)[1]) / 2
    knee, elbow, wrist = (knee_in + knee_out) / 2, (elbow_in + elbow_out) / 2, (wrist_in + wrist_out) / 2
    frames: dict[str, Limb | Trunk] = {
        "thighL": Limb(hip, knee, knee_out - knee_in),
        "shinL": Limb(knee, ankle, knee_out - knee_in),
        "upperArmL": Limb(shoulder, elbow, elbow_out - elbow_in),
        "forearmL": Limb(elbow, wrist, wrist_out - wrist_in),
        "torso": trunk_of(model, hip[1], shoulder[1]),
    }
    for on, pattern in FLESH.items():
        frames[on] = centred(frames[on], np.concatenate([points for name, points in model.muscles.items() if re.search(pattern, name)]))
    return frames


def centred(limb: Limb, flesh: np.ndarray) -> Limb:
    """The limb with its middle in the flesh: a thigh is not round about the line from hip to knee, and our limbs are round about theirs."""
    t, angle, distance = limb.place(flesh)
    x, z = distance * np.sin(np.radians(angle)), distance * np.cos(np.radians(angle))
    shares = np.arange(0.2, 0.951, 0.05)
    parts = [np.abs(t - share) < 0.03 for share in shares]
    ends = np.array([[np.percentile(each[part], (0.5, 99.5)) for each in (x, z)] for part in parts])
    return replace(limb, shares=shares, beside=ends.mean(axis=2), half=(ends[:, 0, 1] - ends[:, 0, 0]) / 2)


def trunk_of(model: Model, hip: float, shoulder: float) -> Trunk:
    """The half axes of the trunk every centimetre, from its bones and muscles without the arms."""
    head = float(model.bones["atlas"][:, 1].max())
    body = [points for name, points in model.muscles.items() if not ARM.search(name) and ours_of(name) not in ("quadriceps", "hamstrings", "adductors")]
    flank = np.concatenate([points for name, points in (*model.bones.items(), *model.muscles.items()) if FLANK.search(name)])
    points = np.concatenate([*body, *(each for name, each in model.bones.items() if re.search(r"rib|sternum|hip bone|scapula|vertebra", name))])
    heights = np.arange(hip - 0.06, head + 0.02, 0.01)
    rows = []
    for height in heights:
        part = points[np.abs(points[:, 1] - height) < 0.006]
        front, back = np.percentile(part[:, 2], 99.7), np.percentile(part[:, 2], 0.3)
        wide = np.abs(flank[np.abs(flank[:, 1] - height) < 0.006, 0])
        rows.append((np.percentile(wide, 99.7), (front + back) / 2, (front - back) / 2))
    side, middle, depth = np.array(rows).T
    return Trunk(hip, shoulder, head, heights, side, middle, depth)
