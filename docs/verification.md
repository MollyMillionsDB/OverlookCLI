# Development acceptance evidence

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
secret exclusions have fixture coverage. Live running-container bindings,
host-specific permissions, installation and rollback await a separate gate.
No deployed health check or notification behavior has been modified.
