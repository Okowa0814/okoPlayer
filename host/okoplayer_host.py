#!/usr/bin/python3
"""Shows the current track on Discord.

Chrome starts this program and talks to it over stdin/stdout (native messaging).
It talks to the Discord app over its local socket. Nothing is sent anywhere else.
"""

import json
import os
import select
import socket
import struct
import sys
import time

# Discord accepts about five updates in 20 seconds
MIN_INTERVAL = 4.0
RETRY_INTERVAL = 15.0

HANDSHAKE, FRAME, CLOSE, PING, PONG = range(5)


class DiscordError(Exception):
    pass


def text(value):
    """Discord wants 2 to 128 characters."""
    value = (value or "").strip()
    if not value:
        return None
    return value[:128] if len(value) > 1 else value + "\u200b"


def activity(track):
    """The Discord activity for a track, or None when nothing should be shown."""
    if not track or not track.get("playing"):
        return None
    result = {
        # 2: "Listening to"; and show the title instead of the app name in the member list
        "type": 2,
        "status_display_type": 2,
        "details": text(track.get("title")),
        "state": text(track.get("artist")),
    }
    assets = {
        "large_image": track.get("cover") if len(track.get("cover") or "") <= 256 else None,
        "large_text": text(track.get("album")),
    }
    assets = {key: value for key, value in assets.items() if value}
    if assets:
        result["assets"] = assets
    start = int(track["at"] - track["position"] * 1000)
    result["timestamps"] = {"start": start}
    if track.get("duration"):
        result["timestamps"]["end"] = start + int(track["duration"] * 1000)
    if (track.get("url") or "").startswith("https://"):
        result["buttons"] = [{"label": "在 YouTube Music 聆聽", "url": track["url"]}]
    return {key: value for key, value in result.items() if value is not None}


class Discord:
    def __init__(self, client_id):
        self.client_id = client_id
        self.socket = None
        self.buffer = b""

    def connect(self):
        base = os.environ.get("XDG_RUNTIME_DIR") or "/tmp"
        folders = [base, base + "/app/com.discordapp.Discord", base + "/snap.discord"]
        for path in (f"{folder}/discord-ipc-{number}" for folder in folders for number in range(10)):
            candidate = socket.socket(socket.AF_UNIX)
            candidate.settimeout(5)
            try:
                candidate.connect(path)
            except OSError:
                candidate.close()
                continue
            self.socket = candidate
            self.buffer = b""
            self.send(HANDSHAKE, {"v": 1, "client_id": self.client_id})
            code, reply = self.receive()
            if code == CLOSE or reply.get("evt") != "READY":
                raise DiscordError(reply.get("message", "refused"))
            return True
        return False

    def send(self, code, payload):
        data = json.dumps(payload).encode()
        self.socket.sendall(struct.pack("<II", code, len(data)) + data)

    def receive(self):
        """Waits for one whole frame."""
        while True:
            if len(self.buffer) >= 8:
                code, length = struct.unpack("<II", self.buffer[:8])
                if len(self.buffer) >= 8 + length:
                    data = self.buffer[8:8 + length]
                    self.buffer = self.buffer[8 + length:]
                    return code, json.loads(data)
            chunk = self.socket.recv(65536)
            if not chunk:
                raise ConnectionError("Discord closed the connection")
            self.buffer += chunk

    def handle_input(self):
        """Answers pings. Raises when Discord goes away."""
        code, payload = self.receive()
        if code == PING:
            self.send(PONG, payload)
        elif code == CLOSE:
            raise ConnectionError(payload.get("message", "closed"))
        elif payload.get("evt") == "ERROR":
            print("discord:", payload.get("data"), file=sys.stderr)

    def show(self, what):
        self.send(FRAME, {
            "cmd": "SET_ACTIVITY",
            "args": {"pid": os.getppid(), "activity": what},
            "nonce": str(time.monotonic_ns()),
        })

    def close(self):
        if self.socket:
            self.socket.close()
        self.socket = None


def read_message(stream):
    """One message from Chrome, or None when it closed the connection."""
    header = stream.read(4)
    if len(header) < 4:
        return None
    return json.loads(stream.read(struct.unpack("=I", header)[0]))


def report(state):
    data = json.dumps({"state": state}).encode()
    sys.stdout.buffer.write(struct.pack("=I", len(data)) + data)
    sys.stdout.buffer.flush()


def main():
    # Unbuffered, so select() and read() agree on what is waiting
    chrome = os.fdopen(sys.stdin.fileno(), "rb", buffering=0)
    discord = None
    client_id = ""
    wanted = shown = None
    next_send = next_try = 0.0

    def lost(state):
        nonlocal shown, next_try
        discord.close()
        shown = None
        next_try = time.monotonic() + RETRY_INTERVAL
        report(state)

    while True:
        now = time.monotonic()
        connected = discord is not None and discord.socket is not None
        # Sleep until there is input, or until the next send or connection attempt is due
        timeout = None
        if connected and wanted != shown:
            timeout = max(0.0, next_send - now)
        elif not connected and wanted:
            timeout = max(0.0, next_try - now)
        sources = [chrome] + ([discord.socket] if connected else [])
        ready = select.select(sources, [], [], timeout)[0]

        if chrome in ready:
            message = read_message(chrome)
            if message is None:
                break
            if message["clientId"] != client_id:
                if discord:
                    discord.close()
                client_id = message["clientId"]
                discord = Discord(client_id)
                shown, next_try = None, 0.0
            wanted = activity(message.get("track"))
            continue

        try:
            if connected and discord.socket in ready:
                discord.handle_input()
            elif connected and wanted != shown:
                discord.show(wanted)
                shown = wanted
                next_send = time.monotonic() + MIN_INTERVAL
            elif not connected and wanted:
                if discord.connect():
                    report("connected")
                else:
                    lost("no-discord")
        except DiscordError as error:
            print("discord:", error, file=sys.stderr)
            lost("error")
        except (OSError, ValueError):
            lost("no-discord")

    # Chrome is gone: clear the status right away
    if discord and discord.socket:
        try:
            discord.show(None)
        except OSError:
            pass
        discord.close()


if __name__ == "__main__":
    main()
