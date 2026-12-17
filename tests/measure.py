"""Optional CI-only token measurement. No tokenizer in production."""
import json
import tiktoken
from .test_discovery import Discovery
from overlook.render import render

report = Discovery().request()
rows = report["results"]["docker"]["data"]
rows[:] = [dict(rows[0], name=f"app-{n}", id=f"synthetic-{n}") for n in range(24)]
report.pop("scope")
tokenizer = tiktoken.get_encoding("o200k_base")
pretty = len(tokenizer.encode(json.dumps(report, indent=2)))
compact = len(tokenizer.encode(render(report, "agent")))
print(f"pretty={pretty} agent={compact} saving={1-compact/pretty:.1%}")
assert compact <= pretty * 0.6
