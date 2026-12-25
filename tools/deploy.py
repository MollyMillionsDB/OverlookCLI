"""Install immutable releases and replace a single public symlink on Linux."""
import fcntl
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
FILES = ("__init__", "__main__", "core", "routes", "api", "render", "collectors/__init__",
         "collectors/containers", "collectors/mounts", "collectors/native", "collectors/monitors",
         "collectors/shares", "collectors/relationships", "collectors/checks", "collectors/infrastructure")
LAUNCH = """#!{python} -IB
import os, runpy, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
runpy.run_module("overlook", run_name="__main__")
"""


def directory(path):
    if not path.is_symlink():
        path.mkdir(mode=0o755, exist_ok=True)
        meta = path.stat()
        if path.is_dir() and meta.st_uid == os.geteuid() and not meta.st_mode & 0o022:
            return
    raise RuntimeError(f"Untrusted directory: {path}")


def managed(link, base):
    if not link.is_symlink():
        if link.exists():
            raise RuntimeError(f"Refusing to overwrite {link}")
        return None
    target = link.readlink()
    if (target.parent.parent != base or target.name != "overlook-cli"
            or not re.fullmatch(r"release-[a-z0-9_]+", target.parent.name)
            or target.parent.is_symlink() or target.is_symlink() or not target.is_file()
            or not (target.parent / ".managed").is_file()):
        raise RuntimeError(f"Unrecognized link: {link}")
    return target


def switch(link, target):
    with tempfile.TemporaryDirectory(dir=link.parent) as tmp:
        pending = Path(tmp) / "new"
        pending.symlink_to(target)
        os.replace(pending, link)


def verify(target):
    for option in ("--version", "--list"):
        subprocess.run([target, option], check=True, timeout=10,
                       cwd="/", env={"PATH": "/usr/bin:/bin"}, stdout=subprocess.DEVNULL)


def stage(base, source):
    dest = Path(tempfile.mkdtemp(prefix="release-", dir=base))
    try:
        for module in FILES:
            relative = Path("overlook") / (module + ".py")
            src = source / relative
            if src.is_symlink() or not stat.S_ISREG(src.stat().st_mode):
                raise RuntimeError("Expected regular package file")
            data = src.read_bytes()
            compile(data, str(relative), "exec")
            out = dest / relative
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(data)
            out.chmod(0o644)
        target = dest / "overlook-cli"
        target.write_text(LAUNCH.format(python=sys.executable))
        target.chmod(0o755)
        (dest / ".managed").write_text("OverlookCLI\n")
        verify(target)
        dest.chmod(0o755)
        return target
    except BaseException:
        shutil.rmtree(dest)
        raise


def deploy(action, prefix=Path("/usr/local"), source=ROOT):
    if action not in ("install", "rollback", "uninstall"):
        raise ValueError("Invalid action")
    base = prefix / "libexec" / "overlook"
    link = prefix / "bin" / "overlook"
    previous = base / "previous"
    for path in (prefix, link.parent, base.parent, base):
        directory(path)
    with (base / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        current = managed(link, base)
        old = managed(previous, base)
        if action == "uninstall":
            if current:
                link.unlink()
            print("Command removed. Releases, profiles and state retained.")
            return
        if action == "rollback":
            if not old or old == current:
                raise RuntimeError("No previous release available")
            verify(old)
            candidate = old
        else:
            candidate = stage(base, source)
        try:
            if current:
                switch(previous, current)
            switch(link, candidate)
            verify(link)
        except BaseException:
            if link.is_symlink() and link.readlink() == candidate:
                if current:
                    switch(link, current)
                else:
                    link.unlink()
            if old:
                switch(previous, old)
            else:
                previous.unlink(missing_ok=True)
            raise
        print(f"Active release: {candidate.parent.name}")


if __name__ == "__main__":
    if sys.version_info < (3, 10) or os.geteuid() != 0:
        sys.exit("Requires root and Python 3.10+")
    os.umask(0o022)
    deploy(sys.argv[1])
