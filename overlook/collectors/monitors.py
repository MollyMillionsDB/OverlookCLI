"""Read an existing filesystem monitor's persisted status; never run it."""
import datetime
import json
import math
import os
from pathlib import Path
import stat
import time
import uuid

from ..core import Failure, LIMIT, read, reason


# Fixed adapter location, not an arbitrary path supplied by a profile.
STATE = Path("/var/lib/overlook-fs-monitor/status.json")
BOOT = "/proc/sys/kernel/random/boot_id"
MAX_AGE = 180  # Three nominal one-minute cycles; review hint, not alert policy.
DELIVERY = {"current", "pending", "accepted", "retry pending"}


def read_state(path):
    """Only a bounded regular root-owned file in a trusted local directory."""
    if os.name != "posix" or not hasattr(os, "O_NOFOLLOW"):
        raise Failure("unavailable")
    directory = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        meta = os.fstat(directory)
        if meta.st_uid != 0 or meta.st_mode & 0o022:
            raise Failure("denied")
        candidate = os.stat(path.name, dir_fd=directory, follow_symlinks=False)
        if not stat.S_ISREG(candidate.st_mode) or candidate.st_uid != 0 or candidate.st_mode & 0o022:
            raise Failure("denied")
        fd = os.open(path.name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK,
                     dir_fd=directory)
        with os.fdopen(fd, "rb") as stream:
            meta = os.fstat(stream.fileno())
            if not stat.S_ISREG(meta.st_mode) or meta.st_uid != 0 or meta.st_mode & 0o022:
                raise Failure("denied")
            if meta.st_size > LIMIT:
                raise Failure("truncated")
            raw = stream.read(LIMIT + 1)
            if len(raw) > LIMIT:
                raise Failure("truncated")
            return raw.decode("utf8")
    finally:
        os.close(directory)


def boot_id(value):
    if not isinstance(value, str):
        raise ValueError
    return uuid.UUID(value)


def no_duplicates(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError
    return result


def project(raw):
    """Project known fields only; no messages, check keys or restart history."""
    state = json.loads(raw, object_pairs_hook=no_duplicates)
    if not isinstance(state, dict):
        raise ValueError
    checked = state["checked_at"]
    if type(checked) not in (int, float) or not math.isfinite(checked) or checked < 0:
        raise ValueError
    when = datetime.datetime.fromtimestamp(checked, datetime.timezone.utc).isoformat()
    boot = boot_id(state["boot_id"])
    row = dict(name="filesystem", checked_at=when)
    for key in ("observed", "stable", "announced"):
        # Older healthy states can omit announced until the first notification.
        entries = state.get(key, {}) if key == "announced" else state[key]
        if not isinstance(entries, dict) or not all(isinstance(v, str) for v in entries.values()):
            raise ValueError
        row[key + "_count"] = len(entries)
    unknown = state["unknown"]
    if not isinstance(unknown, list) or not all(isinstance(v, str) for v in unknown):
        raise ValueError
    row["unknown_count"] = len(set(unknown))
    delivery = state["delivery_status"]
    if not isinstance(delivery, str) or delivery not in DELIVERY:
        raise ValueError
    row["delivery_status"] = delivery
    row["last_health"] = ("unhealthy" if row["observed_count"] else
                          "unknown" if row["unknown_count"] else "healthy")
    return row, checked, boot


def freshness(row, checked, previous_boot, current_boot, now):
    """Keep the last observed health separate from whether it is still fresh."""
    delta = now - checked
    row["age_s"] = int(delta)
    row["max_age_s"] = MAX_AGE
    if current_boot is not None:
        row["same_boot"] = current_boot == previous_boot
    if delta < 0:
        row["freshness"] = "future"
    elif current_boot is None:
        row["freshness"] = "unknown"
    elif not row["same_boot"]:
        row["freshness"] = "previous_boot"
    elif delta > MAX_AGE:
        row["freshness"] = "stale"
    else:
        row["freshness"] = "fresh"
    return row


def monitors(session, scope):
    row, checked, old_boot = project(read_state(STATE))
    errors = []
    try:
        current_boot = boot_id(read(BOOT, 128).strip())
    except Exception as exc:
        current_boot = None
        errors.append(dict(target="boot", reason=reason(exc)))
    return [freshness(row, checked, old_boot, current_boot, time.time())], errors
