"""Read bounded, opt-in Markdown metadata. Never follow links or publish a vault."""
import re
import stat
from pathlib import Path
from urllib.parse import unquote


def read_note(root, relative, limit):
    path = root
    for part in Path(relative).parts:
        if part in ("..", ".", "") or Path(part).anchor:
            raise ValueError()
        path = path / part
        if path.is_symlink():
            raise ValueError()
    if not stat.S_ISREG(path.stat().st_mode):
        raise ValueError()
    with path.open("rb") as stream:
        return stream.read(limit).decode("utf-8-sig", "ignore")


def split_note(text):
    """Only accept uncomplicated top-level scalars, fail closed on ambiguity."""
    text = text.removeprefix("\ufeff")
    # Python splitlines also recognizes Unicode separators that Markdown
    # treats as ordinary text. Never create a heading from one of those.
    if re.search(r"[\x0b\x0c\x1c-\x1e\x85\u2028\u2029\ufeff]", text):
        raise ValueError()
    lines = text.splitlines(keepends=True)
    if not lines or lines[0].strip() != "---":
        if text.lstrip().startswith("---"):
            raise ValueError()
        return {}, text
    fields = {}
    for i, line in enumerate(lines[1:], 2):
        line = line.rstrip("\r\n")
        if line.strip() == "---":
            if line[0].isspace():
                raise ValueError()
            return fields, "".join(lines[i:])
        if not line.strip() or line.lstrip().startswith("#") or line.lstrip().startswith("- "):
            continue
        match = re.fullmatch(r"([a-zA-Z0-9_-]+):\s*(.*)", line)
        if not match:
            raise ValueError()
        key, value = match.groups()
        key = key.lower()
        if key in fields or value.startswith(("|", ">")):
            raise ValueError()
        fields[key] = value.strip().strip("'\"")
    raise ValueError()


def metadata(text):
    return split_note(text)[0]


def section_bounds(lines, heading):
    """Same conservative Markdown subset for approved previews and writes."""
    starts = [i for i, line in enumerate(lines) if line.rstrip("\r\n") == "## "+heading]
    if len(starts) != 1:
        return None
    start, = starts
    end = len(lines)
    for i, raw in enumerate(lines):
        line = raw.rstrip("\r\n")
        if i > start and re.match(r"^\s*#{1,2}(?:\s|$)", line):
            end = i
            break
        if (re.match(r"^\s*<(?:[a-zA-Z/!?])", line) or "<!--" in line or "-->" in line or re.match(r"^\s*(?:\x60{3}|~{3})", line)
                or i > start and re.fullmatch(r"\s*(?:=+|-+)\s*", line)):
            return None
    return start, end


def task_rows(lines):
    """Use the same dense, flat row numbering in projections and edits."""
    for i, line in enumerate(lines):
        if re.match(r"^- \[[ xX]\] \s*\S", line):
            yield i


def project_tasks(doc):
    if doc is None:
        return None
    lines = doc.splitlines()
    return "\n".join(lines[i] for i in task_rows(lines))


def knowledge(root, areas, sections, reader=read_note, catalog=None):
    root = Path(root)
    if not root.is_absolute() or root.is_symlink():
        raise ValueError()
    index = reader(root, "INDEX.md", 262144)
    if len(index.encode()) >= 262144:
        raise ValueError()
    homes, items, docs = set(), [], {}
    skipped = 0
    count = 0
    # The structural index must list each home before its subjects.
    for link in re.findall(r"\]\(([^)]+\.md)\)", index):
        rel = unquote(link)
        parts = rel.split("/")
        if (len(parts) not in (2, 3) or parts[0][:5] not in areas
                or not re.fullmatch(r"\d\d-\d\d .+", parts[0])
                or any(not part or part.startswith(".") or "\\" in part for part in parts)):
            continue
        subject = bool(re.match(r"^\d\d\.\d\d ", parts[-1]))
        folder = "/".join(parts[:-1])
        if len(parts) == 3 and parts[0] not in homes:
            continue
        if subject and folder not in homes:
            continue
        count += 1
        if count > 512:
            skipped += 1
            break
        try:
            text = reader(root, rel, 8192)
            fields, body = split_note(text)
            if fields.get("visibility", "normal" if subject else "") != "normal":
                continue
            if not subject:
                homes.add(folder)
                continue
            name = parts[-1][:-3]
            status = fields.get("status", "")
            if not re.fullmatch(r"[a-z-]{0,32}", status):
                status = ""
            items.append(dict(name=name, home=parts[1], status=status))
            # Opt-in project activity only. Bulk Git edits are not work signals.
            activity = fields.get("last_activity", "")
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", activity):
                from datetime import date
                try:
                    items[-1]["activity"] = date.fromisoformat(activity).isoformat()
                except ValueError:
                    pass
            if catalog is not None:
                catalog[name] = rel if name not in catalog else None
                items[-1]["area"] = parts[0]
                action = fields.get("next_action", "")
                if 0 < len(action) <= 180 and action.isprintable():
                    items[-1]["next"] = action
            section = sections.get(name[:5])
            if section and len(docs) < 12:
                lines = body.splitlines(keepends=True)
                bounds = section_bounds(lines, section)
                if bounds:
                    start, end = bounds
                    if end < len(lines) or len(text.encode()) < 8188:
                        excerpt = "".join(lines[start+1:end]).strip("\r\n")
                        docs[name] = "## "+section+"\n"+excerpt[:3000]
        except TimeoutError:
            raise
        except (OSError, ValueError):
            skipped += 1
    if not homes:
        raise ValueError()
    return dict(items=items, docs=docs, skipped=skipped)
