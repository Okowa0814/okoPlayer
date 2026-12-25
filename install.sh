#!/bin/sh
# Packs the extension, adds okoPlayer to the app menu and registers the Discord helper
# with its Chrome profile.
# Everything goes into your home folder. Undo with: ./install.sh --remove
set -eu

here=$(cd "$(dirname "$0")" && pwd)
data="${XDG_DATA_HOME:-$HOME/.local/share}"
helper="$data/okoplayer/profile/NativeMessagingHosts/com.okowa.okoplayer.json"
menu="$data/applications/okoplayer.desktop"
icon="$data/icons/hicolor/scalable/apps/okoplayer.svg"
link="$HOME/.local/bin/okoplayer"

if [ "${1:-}" = "--remove" ]; then
    rm -f "$helper" "$menu" "$icon" "$link"
    echo "Removed. Your login is still in $data/okoplayer; delete that folder to sign out for good."
    exit 0
fi

id=$("$here/pack.sh")

mkdir -p "$(dirname "$helper")" "$(dirname "$menu")" "$(dirname "$icon")" "$(dirname "$link")"

# The profile holds your Google login: only you may read it
chmod 700 "$data/okoplayer"

cat > "$helper" <<JSON
{
    "name": "com.okowa.okoplayer",
    "description": "Shows the current okoPlayer track on Discord",
    "path": "$here/host/okoplayer_host.py",
    "type": "stdio",
    "allowed_origins": ["chrome-extension://$id/"]
}
JSON

cat > "$menu" <<DESKTOP
[Desktop Entry]
Type=Application
Name=okoPlayer
Comment=YouTube Music
Exec=$here/okoplayer
Icon=okoplayer
Categories=AudioVideo;Audio;Player;
StartupWMClass=chrome-music.youtube.com__-Default
DESKTOP

cp "$here/assets/okoplayer.svg" "$icon"
ln -sf "$here/okoplayer" "$link"
echo "Installed. Next: drop $here/dist/okoplayer.crx on chrome://extensions in okoPlayer, see README.md."
