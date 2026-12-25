"""Runs the Discord helper against a fake Discord. Usage: python3 tests/test_host.py"""

import json
import os
import pathlib
import socket
import struct
import subprocess
import sys
import tempfile
import time

HOST = pathlib.Path(__file__).parent.parent / "host" / "okoplayer_host.py"
TRACK = {
    "title": "夜", "artist": "Artist", "album": "Album", "cover": "https://example.com/c.jpg",
    "url": "https://music.youtube.com/watch?v=abc", "playing": True,
    "position": 10.0, "duration": 200.0, "at": 1_000_000_000_000,
}


def frame(sock):
    header = sock.recv(8, socket.MSG_WAITALL)
    code, length = struct.unpack("<II", header)
    return code, json.loads(sock.recv(length, socket.MSG_WAITALL))


def reply(sock, code, payload):
    data = json.dumps(payload).encode()
    sock.sendall(struct.pack("<II", code, len(data)) + data)


def main():
    with tempfile.TemporaryDirectory() as folder:
        server = socket.socket(socket.AF_UNIX)
        server.bind(folder + "/discord-ipc-0")
        server.listen()
        server.settimeout(5)
        helper = subprocess.Popen([sys.executable, HOST], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  env={**os.environ, "XDG_RUNTIME_DIR": folder})

        def tell(track):
            data = json.dumps({"clientId": "123456789012345678", "track": track}).encode()
            helper.stdin.write(struct.pack("=I", len(data)) + data)
            helper.stdin.flush()

        def state():
            return json.loads(helper.stdout.read(struct.unpack("=I", helper.stdout.read(4))[0]))["state"]

        tell(TRACK)
        discord, _ = server.accept()
        discord.settimeout(8)
        assert frame(discord) == (0, {"v": 1, "client_id": "123456789012345678"})
        reply(discord, 1, {"cmd": "DISPATCH", "evt": "READY"})
        assert state() == "connected"

        shown = frame(discord)[1]["args"]["activity"]
        first = time.monotonic()
        assert shown["type"] == 2 and shown["details"].startswith("夜") and len(shown["details"]) >= 2
        assert shown["timestamps"] == {"start": 999_999_990_000, "end": 1_000_000_190_000}
        assert shown["assets"] == {"large_image": TRACK["cover"], "large_text": "Album"}
        assert shown["buttons"][0]["url"] == TRACK["url"]

        # Quick changes: only the last one is sent, and not too soon
        tell({**TRACK, "title": "Skipped"})
        tell({**TRACK, "title": "Last"})
        assert frame(discord)[1]["args"]["activity"]["details"] == "Last"
        assert time.monotonic() - first > 3.5

        reply(discord, 3, {"ping": 1})
        assert frame(discord) == (4, {"ping": 1})

        tell({**TRACK, "playing": False})
        assert frame(discord)[1]["args"]["activity"] is None, "paused: nothing shown"

        # Discord quits: reported, and the helper stays alive
        discord.close()
        assert state() == "no-discord"
        assert helper.poll() is None

        helper.stdin.close()
        assert helper.wait(3) == 0, "ends together with Chrome"
    print("host: all checks passed")


if __name__ == "__main__":
    main()
