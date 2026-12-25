#!/bin/sh
# Packs the extension into dist/okoplayer.crx and prints its id.
# The signing key is made once and kept outside this folder: whoever has it can
# publish an "update" to your okoPlayer, so never share or commit it. With another
# key the extension gets another id, and Chrome treats it as a different one.
set -eu

here=$(cd "$(dirname "$0")" && pwd)
data="${XDG_DATA_HOME:-$HOME/.local/share}/okoplayer"
key="$data/signing-key.pem"

mkdir -p "$data" "$here/dist"
chmod 700 "$data"
if [ ! -s "$key" ]; then
    (umask 077 && openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$key" 2>/dev/null)
fi

# Chrome writes the package next to the folder it packs, and starts with a profile
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -r "$here/extension" "$work/okoplayer"
google-chrome-stable --user-data-dir="$work/profile" --no-message-box \
    --pack-extension="$work/okoplayer" --pack-extension-key="$key" >"$work/log" 2>&1 </dev/null || true
if [ ! -s "$work/okoplayer.crx" ]; then
    cat "$work/log" >&2
    echo "Chrome could not pack the extension." >&2
    exit 1
fi
mv "$work/okoplayer.crx" "$here/dist/okoplayer.crx"
chmod 644 "$here/dist/okoplayer.crx"

# Chrome's id: the start of the public key's SHA-256, written with a-p instead of 0-f
openssl pkey -in "$key" -pubout -outform DER | sha256sum | cut -c1-32 | tr '0-9a-f' 'a-p'
