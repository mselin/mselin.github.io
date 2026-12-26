#!/usr/bin/env python3
"""The download of the agentic coding package: docs/agentic-coding.zip, written from docs/agentic-coding/.

  kit_zip.py           write the archive
  kit_zip.py --check   fail if the archive does not hold what the folder holds (CI)

The archive holds the folder's tracked files under agentic-coding/, each with its mode, so a script unpacks
as a script. --check compares names, modes and contents, not the archive's bytes: the same files compress to
different bytes under another zlib.

Standard library only.
"""

import os
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FOLDER = "docs/agentic-coding"
ARCHIVE = "docs/agentic-coding.zip"
TOP = "agentic-coding"            # the directory the archive unpacks into
EPOCH = (1980, 1, 1, 0, 0, 0)     # one date for every entry: an archive is not newer because it was rebuilt


def main(argv):
    want = entries()
    archive = ROOT / ARCHIVE
    if argv[1:] == ["--check"]:
        if not archive.is_file():
            sys.exit(f"{ARCHIVE} is missing: run python3 .github/scripts/kit_zip.py")
        found = differences(want, read_archive(archive))
        if found:
            sys.exit("\n".join(found) + f"\n{ARCHIVE} does not match {FOLDER}/: run python3 .github/scripts/kit_zip.py")
        print(f"{ARCHIVE} matches {FOLDER}/ ({len(want)} files)")
    elif argv[1:]:
        sys.exit(__doc__)
    else:
        write_archive(archive, want)
        print(f"wrote {ARCHIVE} ({len(want)} files)")


# What the archive should hold.

def entries(root=ROOT, folder=FOLDER):
    """What the archive should hold: {name in the archive: (mode, contents)}."""
    held = {}
    for rel in tracked_files(root, folder):
        path = Path(root) / rel
        mode = 0o755 if os.access(path, os.X_OK) else 0o644
        held[f"{TOP}/{Path(rel).relative_to(folder).as_posix()}"] = (mode, path.read_bytes())
    return held


def tracked_files(root=ROOT, folder=FOLDER):
    """The folder's files that git tracks, as paths from the repository root, sorted."""
    out = subprocess.run(["git", "ls-files", "-z", "--", folder], cwd=root, check=True, capture_output=True)
    return sorted(name for name in out.stdout.decode("utf-8").split("\0") if name)


# Checking an archive: what it holds, and how that differs.

def read_archive(archive):
    """What an archive holds, in the shape of entries()."""
    with zipfile.ZipFile(archive) as held:
        return {info.filename: ((info.external_attr >> 16) & 0o777, held.read(info)) for info in held.infolist()}


def differences(want, have):
    """One line for each file that is missing from the archive, should not be in it, or differs."""
    lines = [f"{name}: not in the archive" for name in sorted(want.keys() - have.keys())]
    lines += [f"{name}: in the archive, not in the folder" for name in sorted(have.keys() - want.keys())]
    for name in sorted(want.keys() & have.keys()):
        if want[name][0] != have[name][0]:
            lines.append(f"{name}: mode {have[name][0]:o} in the archive, {want[name][0]:o} in the folder")
        elif want[name][1] != have[name][1]:
            lines.append(f"{name}: differs")
    return lines


# Writing it.

def write_archive(archive, held):
    """Write the archive. On Linux or macOS: unzip takes the modes only from an archive made on Unix."""
    with zipfile.ZipFile(archive, "w") as out:
        for name in sorted(held):
            mode, data = held[name]
            info = zipfile.ZipInfo(name, date_time=EPOCH)
            info.external_attr = (0o100000 | mode) << 16  # a regular file with this mode
            out.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)


if __name__ == "__main__":
    main(sys.argv)
