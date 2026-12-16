#!/bin/sh
# Bare, it is the gate: `--fail-on-issues` makes clone groups fail too.
# With a subcommand, it passes through: `similar-code` rejects the flag.
if [ $# -eq 0 ]; then
  exec fallow --fail-on-issues
fi
exec fallow "$@"
