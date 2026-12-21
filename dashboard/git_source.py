"""Read approved notes from a pinned Git commit. No checkout or push."""
import os
from pathlib import Path
import re
import subprocess
from .knowledge import knowledge


def run(repo, *args, timeout=12):
    env = dict(PATH="/usr/bin:/bin", HOME=str(Path.home()), LC_ALL="C",
               GIT_TERMINAL_PROMPT="0", GIT_CONFIG_NOSYSTEM="1",
               GIT_CONFIG_GLOBAL=os.devnull, GIT_ALLOW_PROTOCOL="ssh",
               GIT_SSH_COMMAND="ssh -F /dev/null -i ~/.ssh/overlook_lab_readonly "
                               "-o BatchMode=yes -o IdentitiesOnly=yes "
                               f"-o UserKnownHostsFile={repo.parent}/known_hosts -o StrictHostKeyChecking=yes -o ConnectTimeout=6")
    return subprocess.run(["git", "-C", str(repo), "-c", "core.hooksPath=/dev/null", *args],
                          stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, timeout=timeout, env=env, check=True).stdout


def from_commit(repo, commit, config):
    if not re.fullmatch("[0-9a-f]{40,64}", commit):
        raise ValueError()

    def read(_root, path, limit):
        if any(s in (".", "..", "") for s in path.split("/")) or ":" in path:
            raise ValueError()
        spec = commit+":"+path
        try:
            if int(run(repo, "cat-file", "-s", spec)) > 1048576:
                raise ValueError()
            raw = run(repo, "cat-file", "blob", spec)
        except subprocess.CalledProcessError:
            raise FileNotFoundError() from None
        return raw[:limit].decode("utf-8-sig", "ignore")

    paths = {} if config.get("assembly") else None
    result = knowledge(repo, config["areas"], config.get("sections", {}), reader=read, catalog=paths)
    if paths is not None:
        result.update(_catalog=paths, revision=commit)
    result["origin"] = "Git · "+commit[:10]
    return result


def sync(repo, config):
    name = config["repository"]
    if not re.fullmatch(r"[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+", name):
        raise ValueError()
    repo.mkdir(mode=0o700, exist_ok=True)
    if repo.is_symlink() or repo.stat().st_mode & 0o077:
        raise PermissionError()
    if not (repo/"HEAD").exists():
        run(repo, "init", "--bare", "--quiet")
    run(repo, "fetch", "--quiet", "--no-tags", "--no-recurse-submodules", "--depth=1",
        "git@github.com:"+name+".git", "+HEAD:refs/heads/review", timeout=60)
    rev = run(repo, "rev-parse", "refs/heads/review").decode().strip()
    return from_commit(repo, rev, config)
