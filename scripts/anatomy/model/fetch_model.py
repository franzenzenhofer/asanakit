"""Fetch only what the measurement needs, into an empty or existing data folder.

- BodyParts3D 4.0 (CC BY 4.0): the lists, and from the 143 MB archive only the left and middle bones and muscles,
  read by HTTP range. Nothing of the archive is unpacked by name: each member is written as <element id>.obj.
- Ecorche (CC BY-SA 4.0, measuring only): the two meshes BodyParts3D does not have come from it.

Run: python3 -I fetch_model.py <data folder>
"""
import io
import re
import sys
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BP3D = "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST"
ARCHIVE = f"{BP3D}/isa_BP3D_4.0_obj_99.zip"
ECORCHE = "https://raw.githubusercontent.com/Charleeh/ecorche/main/model"
AGENT = {"User-Agent": "anatomy-measure/1.0"}
BLOCK = 1 << 20


class RangeFile(io.RawIOBase):
    """A remote file that is read in blocks of 1 MiB."""

    def __init__(self, url: str) -> None:
        self.url, self.at, self.blocks = url, 0, {}
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD", headers=AGENT), timeout=60) as answer:
            self.size = int(answer.headers["Content-Length"])

    def seekable(self) -> bool:
        return True

    def readable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.at

    def seek(self, offset: int, whence: int = 0) -> int:
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def block(self, i: int) -> bytes:
        if i not in self.blocks:
            span = f"bytes={i * BLOCK}-{min((i + 1) * BLOCK, self.size) - 1}"
            request = urllib.request.Request(self.url, headers={**AGENT, "Range": span})
            with urllib.request.urlopen(request, timeout=120) as answer:
                if answer.status != 206:
                    raise RuntimeError(f"no range answer: {answer.status}")
                self.blocks[i] = answer.read()
        return self.blocks[i]

    def fetch_ahead(self, spans: list[tuple[int, int]]) -> None:
        """The server gives about 60 KB/s a connection, so the blocks of some spans come over four."""
        wanted = sorted({i for start, end in spans for i in range(start // BLOCK, min(end, self.size - 1) // BLOCK + 1)})
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(self.block, wanted))

    def readinto(self, buffer) -> int:
        end = min(self.at + len(buffer), self.size)
        out = b""
        while self.at + len(out) < end:
            place = self.at + len(out)
            i = place // BLOCK
            out += self.block(i)[place - i * BLOCK : end - i * BLOCK]
        buffer[: len(out)] = out
        self.at += len(out)
        return len(out)


def save(url: str, path: Path) -> None:
    if not path.exists():
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=300) as answer:
            path.write_bytes(answer.read())


def wanted_elements(folder: Path) -> list[str]:
    """Every bone and muscle that is not on the right side only."""
    rows = [line.split("\t") for line in (folder / "isa_element_parts.txt").read_text().splitlines()[1:]]
    kinds = {"muscle organ", "bone organ", "zone of muscle organ", "head of muscle organ"}
    found = {row[2].strip() for row in rows if row[1] in kinds or "trapezius" in row[1]}
    right = {row[2].strip() for row in rows if re.search(r"\bright\b", row[1])}
    left = {row[2].strip() for row in rows if re.search(r"\bleft\b", row[1])}
    skin = {row[2].strip() for row in rows if row[1] == "skin"}
    return sorted((found - (right - left)) | skin)


def main(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for name in ("isa_parts_list_e.txt", "isa_element_parts.txt"):
        save(f"{BP3D}/{name}", folder / name)
    for name in ("ecorche.glb", "ecorche.structures.json"):
        save(f"{ECORCHE}/{name}", folder / name)
    meshes = folder / "obj"
    meshes.mkdir(exist_ok=True)
    missing = [each for each in wanted_elements(folder) if not (meshes / f"{each}.obj").exists()]
    if not missing:
        print("nothing to fetch")
        return
    remote = RangeFile(ARCHIVE)
    with zipfile.ZipFile(remote) as archive:
        members = {Path(name).stem: name for name in archive.namelist() if name.endswith(".obj")}
        infos = [archive.getinfo(members[each]) for each in missing if each in members]
        remote.fetch_ahead([(info.header_offset, info.header_offset + info.compress_size + 400) for info in infos])
        for each in missing:
            if each in members:
                (meshes / f"{each}.obj").write_bytes(archive.read(members[each]))
            else:
                print("not in the archive:", each)
    print("meshes:", len(list(meshes.glob("*.obj"))))


main(Path(sys.argv[1]))
