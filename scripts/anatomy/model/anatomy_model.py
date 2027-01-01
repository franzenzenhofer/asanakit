"""The anatomical model as named clouds of surface points, in one frame: metres, x to its left, y up, z to its front, soles at 0.

Meshes come from BodyParts3D. The muscles it does not have (latissimus dorsi, rectus abdominis, internal oblique, transversus)
come from Ecorche, which has the Z-Anatomy versions in the same place.

A muscle is drawn where its flesh is, not its tendon. Ecorche colours tendon and aponeurosis pale (a tint its author made, not a
measurement); `fleshy` keeps only the red part, for a mesh of BodyParts3D by the nearest point of the same muscle in Ecorche.
"""
from __future__ import annotations

import json
import re
import struct
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

SPACING = 0.002
PALE = 0.6  # green over red: flesh has about 0.12, tendon about 0.89
ONLY_IN_ECORCHE = ("latissimus dorsi", "rectus abdominis", "internal oblique", "transversus abdominis")

# Which muscle of asanakit a muscle of the model belongs to. The first pattern that fits counts.
OURS: tuple[tuple[str, str], ...] = (
    ("deltoid", r"deltoid"),
    ("rotatorCuff", r"supraspinatus|infraspinatus|teres minor|subscapularis"),
    ("biceps", r"biceps brachii"),
    ("triceps", r"triceps brachii"),
    ("forearmFlexors", r"flexor carpi|palmaris longus|flexor digitorum (superficialis|profundus)|flexor pollicis longus|pronator teres"),
    ("pectoralis", r"pectoralis major"),
    ("latissimus", r"latissimus"),
    ("trapezius", r"trapezius"),
    ("serratus", r"serratus anterior"),
    ("erectorSpinae", r"iliocostalis|longissimus|(?<!inter)(?<!semi)spinalis thoracis"),
    ("rectusAbdominis", r"rectus abdominis"),
    ("obliques", r"(external|internal) oblique"),
    ("gluteus", r"gluteus maximus"),
    ("hipFlexors", r"psoas|iliacus"),
    ("quadriceps", r"vastus|rectus femoris"),
    ("hamstrings", r"biceps femoris|semitendinosus|semimembranosus"),
    ("adductors", r"adductor (longus|brevis|magnus|minimus)|gracilis|pectineus"),
    ("gastrocnemius", r"gastrocnemius"),
    ("tibialisAnterior", r"tibialis anterior"),
)
NOT_BODY = re.compile(r"hallucis brevis|interosse|lumbrical|digiti minimi|opponens|pollicis brevis|adductor (hallucis|pollicis)|tract$|fascia|linea alba|retinaculum|diaphragm|intercostal|transversus thoracis|pharyngeal|coccygeus|puborectalis")


@dataclass(frozen=True)
class Mesh:
    name: str
    points: np.ndarray
    triangles: np.ndarray
    is_muscle: bool
    # Of each point whether it is flesh. None if the source does not say.
    red: np.ndarray | None = None


def ours_of(name: str) -> str | None:
    return next((ours for ours, pattern in OURS if re.search(pattern, name)), None)


def read_obj(path: Path) -> tuple[np.ndarray, np.ndarray]:
    points, triangles = [], []
    for line in path.read_text(errors="replace").splitlines():
        kind, *rest = line.split() or [""]
        if kind == "v":
            points.append([float(each) for each in rest[:3]])
        elif kind == "f":
            corners = [int(each.split("/")[0]) - 1 for each in rest]
            triangles += [[corners[0], corners[i], corners[i + 1]] for i in range(1, len(corners) - 1)]
    x, y, z = np.array(points).T
    return np.column_stack([x, z, -y]) / 1000, np.array(triangles)


def bodyparts(folder: Path) -> list[Mesh]:
    """Each mesh once, under the shortest name that is its alone."""
    rows = [line.split("\t") for line in (folder / "isa_element_parts.txt").read_text().splitlines()[1:]]
    sizes: dict[str, int] = {}
    for _, name, _ in rows:
        sizes[name] = sizes.get(name, 0) + 1
    names: dict[str, str] = {}
    muscles = {element.strip() for _, name, element in rows if re.fullmatch(r"(zone of |head of )?muscle organ", name) or "trapezius" in name}
    for _, name, element in rows:
        known = names.get(element.strip())
        rank = (sizes[name], "left" not in name, len(name))
        if known is None or rank < (sizes[known], "left" not in known, len(known)):
            names[element.strip()] = name
    return [Mesh(names[path.stem], *read_obj(path), path.stem in muscles) for path in sorted((folder / "obj").glob("*.obj"))]


def ecorche(folder: Path) -> list[Mesh]:
    data = (folder / "ecorche.glb").read_bytes()
    length = struct.unpack("<I", data[12:16])[0]
    gltf, blob = json.loads(data[20 : 20 + length]), data[28 + length :]
    kinds = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}

    def read(index: int) -> np.ndarray:
        accessor = gltf["accessors"][index]
        view = gltf["bufferViews"][accessor["bufferView"]]
        kind, parts = np.dtype(kinds[accessor["componentType"]]), {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[accessor["type"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride", kind.itemsize * parts)
        return np.ndarray((accessor["count"], parts), kind, blob, start, (stride, kind.itemsize)).astype(float)

    meshes = []
    for node in gltf["nodes"]:
        extras = node.get("extras", {})
        if "mesh" not in node or extras.get("side") == "right":
            continue
        primitive = gltf["meshes"][node["mesh"]]["primitives"][0]
        points = read(primitive["attributes"]["POSITION"]) / 10000
        colour = read(primitive["attributes"]["COLOR_0"])
        red = colour[:, 1] < PALE * np.maximum(colour[:, 0], 1)
        meshes.append(Mesh(extras["name"].lower(), points, read(primitive["indices"]).astype(int).reshape(-1, 3), "muscle" in extras["layer"], red))
    return meshes


def laid_onto(meshes: list[Mesh], others: list[Mesh]) -> list[Mesh]:
    """Ecorche is BodyParts3D moved to stand on y = 0. The bones both have say by how much; they must agree to a millimetre."""
    middle = lambda mesh: (mesh.points.min(axis=0) + mesh.points.max(axis=0)) / 2
    there = {mesh.name: middle(mesh) for mesh in others}
    steps = np.array([there[mesh.name] - middle(mesh) for mesh in meshes if BONE.search(mesh.name) and mesh.name in there])
    step = np.median(steps, axis=0)
    spread = float(np.percentile(np.linalg.norm(steps - step, axis=1), 90))
    print(f"ecorche moved by {np.round(step * 1000, 1)} mm onto {len(steps)} bones, 90 % of them within {spread * 1000:.2f} mm")
    if spread > 0.001:
        raise ValueError("the two models do not lie in the same place")
    return [replace(mesh, points=mesh.points + step) for mesh in meshes]


def fleshy(mesh: Mesh, tinted: dict[str, Mesh]) -> Mesh:
    """The mesh without the triangles that are tendon."""
    like = tinted.get(mesh.name)
    if like is None or like.red is None:
        return mesh
    red = like.red if mesh is like else like.red[cKDTree(like.points).query(mesh.points)[1]]
    return replace(mesh, triangles=mesh.triangles[red[mesh.triangles].sum(axis=1) >= 2])


def on_surface(mesh: Mesh, spacing: float = SPACING) -> np.ndarray:
    """Points all over the triangles, evenly by area, and always the same ones."""
    a, b, c = (mesh.points[mesh.triangles[:, i]] for i in range(3))
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    count = max(int(area.sum() / spacing**2 * 3), 200)
    random = np.random.default_rng(1)
    which = random.choice(len(area), count, p=area / area.sum())
    u, v = random.random((2, count))
    flip = u + v > 1
    u, v = np.where(flip, 1 - u, u), np.where(flip, 1 - v, v)
    return a[which] + u[:, None] * (b - a)[which] + v[:, None] * (c - a)[which]


@dataclass(frozen=True)
class Model:
    """Surface points by name, bones and muscles apart."""

    bones: dict[str, np.ndarray]
    muscles: dict[str, np.ndarray]


BONE = re.compile(r"\b(vertebra|sacrum|coccyx|rib|manubrium|sternum|xiphoid process|clavicle|scapula|humerus|radius|ulna|hip bone|femur|patella|tibia|fibula|talus|calcaneus|atlas|axis|occipital bone|parietal bone|frontal bone)$")


def load(folder: Path) -> Model:
    original = [mesh for mesh in bodyparts(folder) if mesh.name != "skin"]
    tinted = laid_onto(ecorche(folder), original)
    meshes = original + [mesh for mesh in tinted if any(each in mesh.name for each in ONLY_IN_ECORCHE)]
    bones = {mesh.name: on_surface(mesh) for mesh in meshes if BONE.search(mesh.name) and "disk" not in mesh.name}
    by_name = {mesh.name: mesh for mesh in tinted}
    chosen = [mesh for mesh in meshes if mesh.is_muscle and not NOT_BODY.search(mesh.name) and "right" not in mesh.name]
    drawn = [fleshy(mesh, by_name) for mesh in chosen]
    return Model(bones, {mesh.name: on_surface(mesh) for mesh in drawn if len(mesh.triangles) > 0})
