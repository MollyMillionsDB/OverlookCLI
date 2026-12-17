import argparse
import json
import sys
from . import __version__, discover
from .api import REGISTRY, DEFAULT_DIR, profiles, unique
from .core import REPORT, Failure
from .render import render


def stdin(limit):
    raw = sys.stdin.buffer.read(limit + 1)
    if len(raw) > limit:
        raise ValueError
    return raw.decode("utf8")


def main(argv=None):
    cmd = argparse.ArgumentParser(prog="overlook", allow_abbrev=False)
    cmd.add_argument("action", nargs="?", choices=["render"])
    cmd.add_argument("-V", "--version", action="version", version=__version__)
    info = cmd.add_mutually_exclusive_group()
    info.add_argument("--list", action="store_true")
    info.add_argument("--profiles", action="store_true")
    info.add_argument("--describe", choices=REGISTRY)
    cmd.add_argument("--profile-dir", default=DEFAULT_DIR)
    cmd.add_argument("-p", "--profile", action="append", default=[])
    for key, (short, _, description, _, _) in REGISTRY.items():
        flags = (["-" + short] if short else []) + ["--" + key]
        cmd.add_argument(*flags, action="append_const", const=key, dest="keys", help=description)
    for flag in ("container", "unit", "path"):
        cmd.add_argument("--" + flag, action="append", default=[])
    cmd.add_argument("--containers-from", choices=["-"])
    formats = cmd.add_mutually_exclusive_group()
    for flag, style in (("-a", "agent"), ("-j", "json"), ("-M", "markdown")):
        formats.add_argument(flag, "--" + style, action="store_const", const=style, dest="style")
    args = cmd.parse_args(argv)
    if args.list or args.describe:
        for name, (_, _, desc, source, fields) in REGISTRY.items():
            if args.describe and name != args.describe:
                continue
            print(f"{name:14} {desc} [{source}] selectors={','.join(fields) or '-'}")
        return 0
    if args.profiles:
        print("\n".join(profiles(args.profile_dir)))
        return 0
    try:
        if args.action:
            if any((args.keys, args.profile, args.container, args.unit, args.path, args.containers_from)):
                raise ValueError
            report = json.loads(stdin(REPORT + 1), object_pairs_hook=unique)
            if report["schema_version"] != 1 or not report["results"]:
                raise ValueError
        else:
            if args.containers_from:
                names = stdin(16384).splitlines()
                if not names:
                    raise ValueError
                args.container.extend(names)
            report = discover(args.keys or (), args.profile, args.profile_dir,
                              containers=args.container, units=args.unit, targets=args.path)
        code = {"complete": 0, "partial": 1, "failed": 3}[report["collection"]]
        output = render(report, args.style)
        if len(output.encode()) > REPORT:
            print("Output exceeds budget. Narrow selectors or request JSON.", file=sys.stderr)
            return 3
        print(output)
        return code
    except (Failure, OSError, TypeError, ValueError, KeyError, AttributeError, RecursionError):
        print("Invalid request, inaccessible profile or invalid input.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
    except Exception:
        print("Internal discovery failure.", file=sys.stderr)
        sys.exit(4)
