"""Finite foreground producer. Only executes the installed CLI with fixed flags."""
import json
import re
import subprocess
import sys
import time

CLI = "/usr/local/bin/overlook"


def schedule(profile, targets):
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}", profile):
        raise ValueError()
    if not 1 <= len(targets) <= 64 or any(not p.startswith("/") or len(p) > 1024 for p in targets):
        raise ValueError()
    paths = [arg for path in targets for arg in ("--path", path)]
    return {
        "host": (15, ["-Hj"]),
        "monitor": (60, ["-wj"]),
        "inventory": (300, ["-drkj", "--connections", *paths]),
        "storage": (300, ["-mj"]),
        "mounts": (300, ["-p", profile, "-j"]),
        "usage": (30, ["--usage", "-j"]),
        "network": (300, ["--devices", "--interfaces", "--listeners", "-j"]),
        "audit": (900, ["--audit", "-j"]),
    }


def observe(args):
    try:
        proc = subprocess.run([CLI, *args], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL, timeout=20)
        if proc.returncode in (0, 1, 3) and len(proc.stdout) <= 1048576:
            return json.loads(proc.stdout)
    except (OSError, ValueError, subprocess.TimeoutExpired):
        pass
    return None


def main():
    jobs = schedule(sys.argv[1], sys.argv[2:])
    deadline = time.monotonic()+72*3600
    due = dict.fromkeys(jobs, 0)
    while time.monotonic() < deadline:
        for name, (interval, args) in jobs.items():
            now = time.monotonic()
            if now >= due[name]:
                due[name] = now + interval
                print(json.dumps([name, observe(args)]), flush=True)
        time.sleep(max(.1, min(due.values())-time.monotonic()))


if __name__ == "__main__":
    try:
        main()
    except (BrokenPipeError, KeyboardInterrupt):
        pass
