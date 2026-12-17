# Installation candidate

[Ubuntu CI run 50097493675](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50097493675)
tested 91c3dff on Python 3.10 and 3.14. Both passed 27 tests plus system
installation under /usr/local, reinstall, rollback, profile comparison,
stopped-container diagnostics, a real running container with a read-only
bind, and uninstall. Installation uses the runner's /usr/bin/python3.
The temporary-prefix tests run under each matrix interpreter.

The hosted runner initially provided a world-writable /usr/local/bin.
The installer refused it. CI prepares a root-owned 0755 bin directory
only on the disposable runner. Do not weaken the installer or automatically
change a deployment host. See [recovery](install.md).

Live deployment, site-specific profile verification and acceptance remain
open. No production service or scheduler changes are part of installation.

## Development acceptance evidence

[Linux run 50095967523](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50095967523)
tested revision 304cd55 on Ubuntu with Python 3.10 and 3.14. Both jobs
passed 22 tests, the host JSON-to-agent pipeline and Docker inspection of
a disposable, stopped container carrying a synthetic Compose project label.
The real Docker check caught a missing Health key that synthetic input alone
did not reproduce. Keep the optional lookup and the direct adapter smoke test.

The CI-only o200k_base measurement used a synthetic mixed report with 24
similarly shaped container rows. Pretty JSON took 3,142 tokens and compact
output took 851 (72.9% reduction). This measures repeated rows, not a
guarantee for individual reports. No tokenizer dependency at runtime.

Namespace changes, mount relationships, systemd results, partial failures and
secret exclusions have fixture coverage. See the later installation evidence above.
