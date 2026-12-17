"""Common budgets and sanitized failure codes."""
import json
import os
import selectors
import subprocess
import time

LIMIT = 256 * 1024
REPORT = 1024 * 1024
BIN = "/usr/bin:/bin"


class Failure(Exception):
    pass


def read(path, limit=LIMIT):
    with open(path, "rb") as stream:
        raw = stream.read(limit + 1)
    if len(raw) > limit:
        raise Failure("truncated")
    return raw.decode("utf8")


def reason(exc):
    if isinstance(exc, Failure):
        return str(exc)
    if isinstance(exc, PermissionError):
        return "denied"
    if isinstance(exc, FileNotFoundError):
        return "unavailable"
    if isinstance(exc, TimeoutError):
        return "timeout"
    return "error"


def encode(value):
    return json.dumps(value, ensure_ascii=True, separators=(",", ":"), allow_nan=False)


class Session:
    def __init__(self):
        self.end = time.monotonic() + 15
        self.cache = {}

    def check(self):
        if time.monotonic() >= self.end:
            raise TimeoutError

    def once(self, key, fn):
        if key not in self.cache:
            try:
                self.cache[key] = (fn(), None)
            except Exception as exc:
                self.cache[key] = (None, reason(exc))
        value, error = self.cache[key]
        if error:
            raise Failure(error)
        return value

    def run(self, *args):
        self.check()
        if os.name != "posix":
            raise Failure("unavailable")
        end = min(self.end, time.monotonic() + 3)
        env = dict(PATH=BIN, LC_ALL="C", HOME="/nonexistent",
                   DOCKER_CONFIG="/nonexistent", DOCKER_HOST="unix:///var/run/docker.sock",
                   SYSTEMD_PAGER="cat", SYSTEMD_COLORS="0")
        with subprocess.Popen(args, env=env, stdin=subprocess.DEVNULL,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                              start_new_session=True) as proc:
            try:
                buffers = {proc.stdout: bytearray(), proc.stderr: bytearray()}
                remaining = LIMIT
                with selectors.DefaultSelector() as sel:
                    for pipe in buffers:
                        sel.register(pipe, selectors.EVENT_READ)
                    while sel.get_map():
                        if time.monotonic() >= end:
                            raise TimeoutError
                        for key, _ in sel.select(max(0, end - time.monotonic())):
                            chunk = os.read(key.fd, 8192)
                            if not chunk:
                                sel.unregister(key.fileobj)
                                continue
                            remaining -= len(chunk)
                            if remaining < 0:
                                raise Failure("truncated")
                            buffers[key.fileobj].extend(chunk)
                if proc.wait(timeout=max(0, end - time.monotonic())):
                    err = buffers[proc.stderr].lower()
                    if b"permission denied" in err or b"access denied" in err:
                        raise PermissionError
                    raise Failure("unavailable")
                return buffers[proc.stdout].decode("utf8")
            except subprocess.TimeoutExpired:
                raise TimeoutError from None
            finally:
                if proc.poll() is None:
                    proc.kill()
