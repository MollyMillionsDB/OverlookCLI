"""Each renderer consumes the same observations. Compact rows share headers."""
import re
from .core import encode


def cell(value):
    if isinstance(value, str) and re.fullmatch(r"[a-zA-Z0-9_./:@+-]+", value):
        if value not in ("true", "false", "null") and not value[0].isdigit():
            return value
    return encode(value)


def human_row(key, row):
    if key == "docker":
        health = " / " + row["health"] if row.get("health") else ""
        return (f"{row['name']:<24} {row['state']}{health}"
                f"   restarts={row['restarts']}   policy={row.get('policy', 'unknown')}")
    if key == "compose":
        return f"{row['name']:<24} {row['project']}   {row.get('files', row.get('directory', ''))}"
    if key == "systemd":
        parts = [row.get("Id", row.get("requested", "")), row["LoadState"]]
        parts += [row[k] for k in ("ActiveState", "SubState", "UnitFileState") if k in row]
        parts += [f"{k}={row[k]}" for k in ("Result", "NRestarts", "LastTriggerUSec") if k in row]
        return "  ".join(parts)
    if key == "mounts":
        label = f"{row['namespace']}:{row['target']}"
        if row.get("present") is False:
            return f"{label}   MISSING"
        mode = "ro" if row["readonly"] else "rw"
        origin = ", ".join(row.get("host_candidates", [])) or row.get("source", "")
        if row.get("host_match") in ("ambiguous", "unknown"):
            origin += "  candidate=" + row["host_match"]
        root = "  root=" + row["root"] if row["root"] != "/" else ""
        return f"{label:<40} {mode}  {row['device']:<6} {row['type']}  {origin}{root}"
    if key == "host":
        return (f"{row.get('os', 'Linux')}  {row['kernel']}  {row['arch']}  "
                f"{row.get('cpus', '?')} CPUs  "
                f"{row['available_kib']/1048576:.1f}/{row['memory_kib']/1048576:.1f} GiB available  "
                f"uptime {row['uptime_s']/86400:.1f} days")
    if key == "monitors":
        return (f"{row['name']}  last={row['last_health']}  {row['freshness']}  "
                f"age={row['age_s']}s  issues={row['observed_count']}  "
                f"unknown={row['unknown_count']}  stable={row['stable_count']}  "
                f"delivery={row['delivery_status']}")
    if key == "checks":
        if row.get("kind") == "pressure":
            return f"{row['name']} {row['sample']} pressure: {row['avg10']:.2f}% / {row['avg60']:.2f}% / {row['avg300']:.2f}% (10/60/300s)"
        if row.get("kind") in ("container", "unit"):
            details = [row["kind"], row["name"], row["assessment"]]
            if "last_result" in row:
                details.append("last=" + row["last_result"])
            if "restarts" in row:
                details.append("restarts=" + str(row["restarts"]))
            return "  ".join(details)
    if key == "relationships" and row.get("relation") != "coverage":
        parts = [row["query"], row["relation"], row["subject"], row["path"]]
        if "destination" in row:
            parts.append("-> " + row["destination"])
        if "via" in row:
            parts.append("via " + row["via"])
        if "state" in row:
            parts.append(row["state"])
        if "readonly" in row:
            parts.append("ro" if row["readonly"] else "rw")
        return "  ".join(parts)
    return "  ".join(f"{k}={cell(v)}" for k, v in row.items())


def render(report, style):
    if style == "json":
        return encode(report)
    compact = style == "agent"
    lines = [f"OverlookCLI {report['cli_version']} schema={report['schema_version']} "
             f"{report['observed_at']} {report['collection']} {report['duration_ms']}ms"]
    if report.get("scope") and style not in (None, "human"):
        lines.append("scope=" + encode(report["scope"]))
    for key, result in report["results"].items():
        lines.append(("" if compact else "\n") + f"[{key}] {result['status']} "
                     f"{result['source']} {result['duration_ms']}ms")
        previous = None
        for row in result.get("data", []):
            if key == "relationships" and row.get("relation") == "ancestor_reference":
                continue
            if style in (None, "human"):
                summary = human_row(key, row)
                lines.append("  " + "".join(c if c.isprintable() else ascii(c)[1:-1] for c in summary))
            elif compact:
                if tuple(row) != previous:
                    previous = tuple(row)
                    lines.append("# " + " ".join(row))
                lines.append(" ".join(cell(v) for v in row.values()))
            else:
                lines.append("  " + "  ".join(f"{k}={cell(v)}" for k, v in row.items()))
        if result.get("data") == []:
            lines.append("[]")
        for issue in result.get("diagnostics", []):
            lines.append("! " + encode(issue))
    body = "\n".join(lines)
    if style == "markdown":
        fence = "~" * max(3, 1 + max(map(len, re.findall(r"~+", body)), default=0))
        return f"## Discovery report\n\n{fence}text\n{body}\n{fence}"
    return body
