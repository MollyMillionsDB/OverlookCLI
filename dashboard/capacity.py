"""Independent same-host NFS observations for the unprivileged Linux review."""
import json
import os
import subprocess
import sys
import time

from overlook.api import discover
from overlook.collectors.mounts import unescape
from overlook.core import read

INTERVAL = 300
TIMEOUT = 4
SLOTS = 4


def identity(row):
    return tuple(row[k] for k in ("device", "source", "root"))


def mount_id(row):
    matches = []
    for line in read("/proc/self/mountinfo").split("\n"):
        if not line:
            continue
        left, right = line.split(" - ", 1)
        fields, fs = left.split(" "), right.split(" ")
        if unescape(fields[4]) == row["target"] and fs[0] != "autofs":
            if fs[0] not in ("nfs", "nfs4") or identity(row) != (
                    fields[2], unescape(fs[1]), unescape(fields[3])):
                raise ValueError()
            matches.append(fields[0])
    if len(matches) != 1:
        raise ValueError()
    return matches[0]


def sizes(stat):
    block = stat.f_frsize or stat.f_bsize
    if block <= 0 or not 0 <= stat.f_bavail <= stat.f_bfree <= stat.f_blocks or not stat.f_blocks:
        raise ValueError()
    return dict(total=block*stat.f_blocks, used=block*(stat.f_blocks-stat.f_bfree),
                available=block*stat.f_bavail)


def measure(row):
    # No directory enumeration or file reads. Refuse a local fallback after unmount.
    expected = mount_id(row)
    fd = os.open(row["target"], os.O_PATH | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        info = dict(line.split(":", 1) for line in read("/proc/self/fdinfo/"+str(fd)).splitlines())
        if info["mnt_id"].strip() != expected:
            raise ValueError()
        result = sizes(os.fstatvfs(fd))
        if mount_id(row) != expected:
            raise ValueError()
        return result
    finally:
        os.close(fd)


def launch(root, row):
    import fcntl
    # The child inherits this lock even across server restarts. A hung kernel
    # call cannot accumulate replacements. Collisions wait for a later round.
    major, minor = map(int, row["device"].split(":"))
    slot = (major+minor) % SLOTS
    fd = os.open(root/("capacity-%d.lock" % slot), os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        proc = subprocess.Popen([sys.executable, "-s", "-m", "dashboard.capacity"],
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=subprocess.DEVNULL, pass_fds=(fd,), start_new_session=True)
        try:
            proc_output, _ = proc.communicate(json.dumps(row).encode(), timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            proc.kill()
            # Do not call communicate(), wait() or Popen.__exit__ on a stuck task.
            proc.stdout.close()
            return dict(status="timeout")
        if proc.returncode:
            return dict(status="unavailable")
        return json.loads(proc_output)
    finally:
        os.close(fd)


class Sampler:
    def __init__(self, root):
        self.root = root
        self.last = {}
        self.previous = {}

    def sample(self):
        result = discover(["shares"])["results"]["shares"]
        rows = result.get("data", [])
        now = int(time.time())
        partial = result["status"] != "ok"
        retained = {}
        for row in rows:
            path = row["target"]
            prior = self.previous.get(path)
            if prior and (row["state"] in ("unknown", "changing") or
                          (partial and row["state"] not in ("failed", "missing", "different", "automount-off"))):
                row["prior"] = prior
                retained[path] = prior
            if row["state"] in ("missing", "failed", "different", "automount-off"):
                retained[path] = row["state"]
        if partial:
            seen = {r["target"] for r in rows}
            for path, state in self.previous.items():
                if path not in seen:
                    rows.append(dict(target=path, policy="unknown", state="unknown", prior=state))
                    retained[path] = state
        self.previous = retained
        measured = {}
        for row in rows:
            if row["state"] != "mounted":
                continue
            key = identity(row)
            if key not in measured:
                try:
                    if len(measured) >= 16:
                        sample = dict(status="limit")
                    else:
                        sample = launch(self.root, row)
                except BlockingIOError:
                    sample = dict(status="busy")
                except Exception:
                    sample = dict(status="unavailable")
                if sample["status"] == "ok":
                    self.last[key] = dict(sample, at=int(time.time()))
                measured[key] = {**self.last.get(key, {}), **sample}
            row["capacity"] = measured[key]
        # An absent identity must never donate old bytes to a different export.
        self.last = {k: v for k, v in self.last.items() if k in measured}
        return dict(at=now, status=result["status"], rows=rows,
                    gaps=[d["target"] for d in result.get("diagnostics", [])])

    def run(self, events):
        while True:
            try:
                sample = self.sample()
            except Exception:
                sample = dict(status="unavailable", at=int(time.time()), rows=[
                    dict(target=p, policy="unknown", state="unknown", prior=s)
                    for p, s in self.previous.items()])
            events.put(("shares", sample))
            time.sleep(INTERVAL)


if __name__ == "__main__":
    try:
        if os.geteuid() == 0:
            raise PermissionError()
        print(json.dumps(dict(status="ok", **measure(json.load(sys.stdin)))))
    except Exception:
        sys.exit(1)
