// Runs on music.youtube.com. Two jobs:
//   1. light the window with the cover of the current track
//   2. report the current track to background.js, which passes it on to Discord
(() => {
    "use strict";

    const html = document.documentElement;
    let video = null;
    // Last track sent, and the one waiting to be sent
    let last = "";
    let pending = "";
    let settling = 0;
    let settledAt = 0;

    // --- Current track ---------------------------------------------------

    // Google serves covers in any size; ask for the one that is needed
    function coverAt(url, size) {
        return /googleusercontent\.com|ggpht\.com/.test(url)
            ? url.replace(/=w\d+-h\d+.*$|=s\d+.*$/, `=w${size}-h${size}-l90-rj`)
            : url;
    }

    // Ads fill in title and cover just like songs do
    function showingAd() {
        return document.querySelector("ytmusic-player-bar[is-advertisement], ytmusic-player[is-advertisement-playing], #movie_player.ad-showing, #movie_player.ad-interrupting") !== null;
    }

    // Id, time and length of the current song, from page.js; null until it has answered
    function playing() {
        try {
            return JSON.parse(html.dataset.okoPlayer);
        } catch {
            return null;
        }
    }

    // The other scripts ask too
    globalThis.okoShowingAd = showingAd;
    globalThis.okoPlaying = playing;
    globalThis.okoSeek = time => document.dispatchEvent(new CustomEvent("oko-seek", { detail: String(time) }));

    function currentTrack() {
        const meta = navigator.mediaSession.metadata;
        if (!meta?.title || !video || showingAd())
            return null;
        const art = meta.artwork.at(-1)?.src ?? "";
        const id = playing()?.id || new URLSearchParams(location.search).get("v")
            || document.querySelector("a.ytp-title-link")?.href.match(/[?&]v=([\w-]+)/)?.[1];
        return {
            title: meta.title,
            artist: meta.artist,
            album: meta.album,
            cover: coverAt(art, 512),
            url: id ? `https://music.youtube.com/watch?v=${id}` : "",
            playing: !video.paused && !video.ended,
            position: playing()?.time ?? video.currentTime,
            duration: playing()?.duration || (Number.isFinite(video.duration) ? video.duration : 0)
        };
    }

    // --- Ambient light ---------------------------------------------------

    const ambient = document.createElement("div");
    ambient.id = "oko-ambient";
    ambient.setAttribute("aria-hidden", "true");
    document.body.prepend(ambient);
    let litBy = "";

    function light(cover) {
        // A tiny picture is enough: it is blurred anyway, and cheap to scale
        const url = coverAt(cover, 64);
        if (url === litBy)
            return;
        litBy = url;
        const next = new Image();
        next.alt = "";
        next.onload = () => {
            if (url !== litBy)
                return;
            const old = [...ambient.children];
            ambient.append(next);
            requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add("on")));
            setTimeout(() => old.forEach(image => image.remove()), 1300);
        };
        next.src = url;
    }

    // --- Discord ---------------------------------------------------------

    let port = null;
    const button = document.createElement("button");
    button.id = "oko-discord";
    button.className = "oko-bar-button";
    button.type = "button";
    // Built by hand: the page does not allow innerHTML
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "22");
    svg.setAttribute("aria-hidden", "true");
    const shape = document.createElementNS(svg.namespaceURI, "path");
    shape.setAttribute("fill", "currentColor");
    shape.setAttribute("d", "M19.3 5.3A17 17 0 0 0 15.1 4l-.5 1a15.5 15.5 0 0 0-5.2 0L8.9 4a17 17 0 0 0-4.2 1.3C2 9.3 1.3 13.2 1.6 17a17 17 0 0 0 5.2 2.6l1.1-1.8-1.7-.8.4-.3a12 12 0 0 0 10.8 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.4-.7-8.3-3.1-11.7ZM8.5 14.7c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Zm7 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Z");
    svg.append(shape);
    button.append(svg);
    button.addEventListener("click", () => port?.postMessage({ type: "toggle" }));
    // The Application ID can be changed at any time
    button.addEventListener("contextmenu", event => {
        event.preventDefault();
        event.stopPropagation();
        port?.postMessage({ type: "settings" });
    });

    function showStatus({ enabled, configured, state }) {
        button.classList.toggle("on", enabled && configured);
        button.setAttribute("aria-pressed", String(enabled && configured));
        button.title = !configured ? "設定 Discord 狀態"
            : !enabled ? "Discord 狀態：關閉"
            : state === "connected" ? "Discord 狀態：顯示中"
            : state === "no-discord" ? "Discord 狀態：等待 Discord 開啟"
            : state === "error" ? "Discord 狀態：連線失敗，請檢查設定"
            : "Discord 狀態：開啟";
        if (configured)
            button.title += "（按右鍵開啟設定）";
        button.setAttribute("aria-label", button.title);
    }

    function connect() {
        // Gone after the extension is reloaded; this page then needs a reload too
        if (!chrome.runtime?.id)
            return;
        port = chrome.runtime.connect({ name: "player" });
        port.onMessage.addListener(showStatus);
        port.onDisconnect.addListener(() => {
            port = null;
            setTimeout(connect, 1000);
        });
        last = "";
        update();
    }

    // --- Keeping up with the page ----------------------------------------

    function update() {
        const track = currentTrack();
        html.classList.toggle("oko-playing", track !== null);
        if (track?.cover)
            light(track.cover);
        // Position is left out: it changes all the time, and Discord counts on its own
        const key = JSON.stringify(track && [track.title, track.artist, track.playing, track.url, Math.round(track.duration)]);
        // Wait until it has been the same for a moment: between tracks and ads the
        // page shows the new title before it says whether it is an ad
        if (key !== pending) {
            pending = key;
            clearTimeout(settling);
            settling = setTimeout(update, 1200);
            settledAt = performance.now() + 1100;
        } else if (key !== last && port && performance.now() >= settledAt) {
            last = key;
            port.postMessage({ type: "track", track });
        }
    }

    function attach() {
        const found = document.querySelector("video");
        if (found && found !== video) {
            video = found;
            for (const event of ["play", "pause", "ended", "durationchange", "loadeddata"])
                video.addEventListener(event, update);
            video.addEventListener("seeked", () => {
                last = "";
                update();
            });
        }
        const actions = document.querySelector("ytmusic-nav-bar #right-content");
        if (actions && !button.isConnected)
            actions.prepend(button);
    }

    showStatus({ enabled: false, configured: false });
    attach();
    connect();
    // The page sets title and cover a moment after playback starts, without any event
    setInterval(() => {
        attach();
        update();
    }, 1000);
})();
