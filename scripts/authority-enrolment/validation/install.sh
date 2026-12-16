#!/bin/sh
# Disposable Linux x86_64 test only. Pin the official Supabase Auth release and verify the published digest.
set -eu
cd "$(dirname "$0")"
test "$(uname -sm)" = "Linux x86_64" || { echo 'Linux x86_64 required' >&2; exit 1; }
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
curl --disable --proto '=https' --proto-redir '=https' -fsSL --max-time 120 --retry 2 \
  'https://github.com/supabase/auth/releases/download/v2.199.0/auth-v2.199.0-amd64.tar.xz' -o "$archive"
printf '%s  %s\n' '056ed85d91c2077746fbf639e19ffdd557460c561139dada217f9560606d6852' "$archive" | sha256sum -c -
tar xJf "$archive" auth migrations
