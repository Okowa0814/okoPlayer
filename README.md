# okoPlayer

A standalone player window for YouTube Music, with a clean interface and the option to show what you're listening to on Discord.

Playback, sign-in and your library are all handled by the official web page. okoPlayer does not download music, and it does not read your password or cookies.

## Requirements

- Linux and Google Chrome 120 or later
- `openssl` (signs the package) and Python 3 (Discord status)

It has only been used on Arch Linux so far.

## Install

1. Run `./install.sh`. It packs the extension and adds okoPlayer to your application menu.
2. Open okoPlayer, press `Ctrl+N` for a new window, go to `chrome://extensions`, and turn on "Developer mode" in the top right.
3. Drag `dist/okoplayer.crx` from your file manager onto that page and click "Add extension".
4. Close that window, return to okoPlayer and sign in to your Google account.

After that, the puzzle icon in the top right opens the extensions page.

## Update

1. Raise `version` in `extension/manifest.json`, then run `./pack.sh`.
2. Click the puzzle icon in the top right of okoPlayer and drag the new `dist/okoplayer.crx` onto the page. The player reloads by itself.

The private key used for packing is at `~/.local/share/okoplayer/signing-key.pem`. Do not share or upload it. If you lose it, the extension gets a new ID, so you will need to run `./install.sh` again and remove the old extension.

For development, you can also load the `extension` folder directly with "Load unpacked", but the ID will be different and Discord status will not work. Do not enable it at the same time as the packed version.

## Profile

okoPlayer uses its own Chrome profile (`~/.local/share/okoplayer`), so the system treats it as a separate player and other Chrome tabs do not take its place. Your sign-in data is stored there too.

To remove it: `./install.sh --remove`.

## Lyrics

The timing for line-by-line lyrics comes from [LRCLIB](https://lrclib.net). When you open lyrics on the player page, the song title, artist, album and length are sent to it. No account data is sent.
If no lyrics are found for the same version of the song, the original YouTube Music lyrics are shown. If neither has any, the side panel closes and the cover or video is centered.
The side panel is closed by default. Use "Lyrics" and "Up next" in the top right to open or close it. Click a line to jump to that point in the song.

## Clear temporary files

The trash icon in the top right clears the cache of this Chrome profile. Your sign-in and settings are kept.

## Discord status

Each person uses their own Application ID:

1. On the [Discord developer page](https://discord.com/developers/applications), click New Application and name it okoPlayer. This name appears in your status.
2. Copy the Application ID from General Information.
3. Click the Discord icon in the top right of okoPlayer and paste the ID into the settings page. It saves automatically.

After that, the same icon turns the status on and off. **Right-click** it to open the settings page again and change the ID.
The Application ID is public information. A Bot Token or Client Secret is not needed here, so do not paste one in.

The status clears automatically when you pause, when an ad plays, or when you close okoPlayer.

## Files

| Path | Purpose |
|---|---|
| `extension/style.css` | Look of the interface |
| `extension/content.js` | Glow around the cover; also reads the current song |
| `extension/nowplaying.js` | Player page: controls, cover/video switch, lyrics or queue |
| `extension/home.js` | Home page: large heading, with large covers for the first row of recommendations |
| `extension/lyrics.js` | Lyrics that light up line by line in time with the song |
| `extension/match.js` | Decides whether lyrics belong to the same song. Test: `node tests/test_match.js` |
| `extension/singers.js` | 同一位歌手的日文名和英文名，找不到歌詞時可以在這裡加 |
| `extension/tools.js` | Buttons for clearing temporary files and managing the extension |
| `extension/page.js` | Asks the YouTube Music player for the current time and length |
| `extension/background.js` | Passes the song to the Discord helper |
| `extension/options.*` | Discord settings page |
| `host/okoplayer_host.py` | Talks to Discord on this computer |
| `assets/okoplayer.svg` | Icon; `extension/icons` and `assets/discord.png` are generated from it |
| `okoplayer` | Launcher |
| `pack.sh` | Packs `extension` into `dist/okoplayer.crx` |
| `install.sh` | Installs okoPlayer; `--remove` removes it |
| `tests/test_host.py` | Tests for the helper: `python3 tests/test_host.py` |

The interface may break when YouTube Music changes its design. Usually only the component names in `style.css` need adjusting.

## Disclaimer

This is a personal project and is not affiliated with YouTube, Google, Apple or Discord.
