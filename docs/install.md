# Linux installation and recovery

Use a trusted checkout on a host with /usr/bin/python3 (3.10+), Bash and
sudo for a non-root operator. The installer executes checkout code as root.
Review the revision and local changes first. Keep profiles out of Git.

```sh
git clone https://github.com/MollyMillionsDB/OverlookCLI.git
cd OverlookCLI
bash install.sh
/usr/local/bin/overlook --version
overlook --list
```

For updates, from the clean checkout run `git pull --ff-only && bash install.sh`.
Use `bash install.sh rollback` to swap the active and previous releases.
The first installation has no previous release. Run `bash uninstall.sh` to
remove the managed public link. Profiles, state and release directories remain.
Reinstall with the trusted checkout to restore the command.

Each install creates an immutable-by-convention root-owned directory under
/usr/local/libexec/overlook. The launcher uses isolated Python, disables
bytecode writes and resolves its own release. The installer checks syntax,
imports, version and inventory before changing /usr/local/bin/overlook.
Activation replaces one symlink atomically. A failed post-switch verification
restores the previous link. Release directories are intentionally retained
for recovery and can accumulate. Inspect current and previous links before
any separate cleanup. No automatic pruning.

If the command exists outside this installation or an installation directory
is writable by others, stop and inspect ownership and links. Never change
shared directory permissions automatically. The hosted CI job prepares its
own temporary environment. Do not copy its setup to a real host.

## Private profiles

Only use local regular files from trusted administrators. Use a private
directory at /etc/overlook/profiles.d with root ownership and mode 0700,
and JSON files mode 0600 for root-only discovery. Run with the absolute
installed path under sudo only for checks requiring such access. Ordinary
host discovery works without profiles or elevation. Updating the checkout,
installing and uninstalling never edits profiles or service state.

Check the version from outside the checkout, run a small scoped report,
review identifiers and diagnostics locally, then compare mount identity,
root and access flags against known expectations. Treat missing evidence as
unknown. If collection fails, retain the previous deployment and inspect the
reported source and permissions. Do not restart services to test discovery.
