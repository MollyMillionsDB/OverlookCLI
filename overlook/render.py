"""Each renderer consumes the same observations. Compact rows share headers."""
import re
from .core import encode


def cell(value):
    if isinstance(value, str) and re.fullmatch(r"[a-zA-Z0-9_./:@+-]+", value):
        if value not in ("true", "false", "null") and not value[0].isdigit():
            return value
    return encode(value)


def render(report, style):
    if style == "json":
        return encode(report)
    compact = style == "agent"
    lines = [f"OverlookCLI {report['cli_version']} schema={report['schema_version']} "
             f"{report['observed_at']} {report['collection']} {report['duration_ms']}ms"]
    if report.get("scope"):
        lines.append("scope=" + encode(report["scope"]))
    for key, result in report["results"].items():
        lines.append(("" if compact else "\n") + f"[{key}] {result['status']} "
                     f"{result['source']} {result['duration_ms']}ms")
        previous = None
        for row in result.get("data", []):
            if compact:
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
