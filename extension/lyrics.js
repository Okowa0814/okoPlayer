// Lyrics that follow the song. YouTube Music only has plain text, so the timing
// comes from LRCLIB (background.js asks for it). Without a match for this exact
// recording, the page's own lyrics stay.
(() => {
    "use strict";

    const html = document.documentElement;
    const zh = html.lang.toLowerCase().startsWith("zh");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");

    const box = document.createElement("div");
    box.id = "oko-lyrics";
    box.className = "oko-own";
    let lines = [];
    let active = -1;
    // The video id these lines were found for
    let linesFor = "";
    // Scrolling by hand pauses the following for a moment
    let handsOffUntil = 0;

    // "[01:23.45][02:34.56]words" -> one entry per time
    function parse(text) {
        const offset = Number(text.match(/^\[offset:\s*([+-]?\d+)\]/m)?.[1] ?? 0) / 1000;
        const found = [];
        for (const row of text.split(/\r?\n/)) {
            const times = [...row.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
            const words = row.replace(/\[[^\]]*\]/g, "").replace(/<\d+:[\d.]+>/g, "").trim();
            for (const [, minutes, seconds] of times)
                found.push({ at: Math.max(0, minutes * 60 + Number(seconds.replace(":", ".")) - offset), words });
        }
        return found.sort((a, b) => a.at - b.at);
    }

    function show(text) {
        lines = text ? parse(text) : [];
        active = -1;
        handsOffUntil = 0;
        html.classList.toggle("oko-synced", lines.length > 0);
        const waiting = document.createElement("p");
        waiting.className = "oko-waiting";
        waiting.textContent = zh ? "正在找歌詞…" : "Looking for lyrics…";
        box.replaceChildren(waiting, ...lines.map(line => {
            const element = document.createElement("button");
            element.type = "button";
            element.className = "oko-line";
            element.textContent = line.words || "♪";
            element.addEventListener("click", () => {
                okoSeek(line.at);
                handsOffUntil = 0;
            });
            line.element = element;
            return element;
        }));
        if (lines.length > 0) {
            const source = document.createElement("p");
            source.textContent = zh ? "歌詞來源：LRCLIB" : "Lyrics from LRCLIB";
            box.append(source);
        }
        box.scrollTop = 0;
    }

    function follow() {
        const playing = okoPlaying();
        // While the page changes songs, these lines may already be the wrong ones
        if (!playing || lines.length === 0 || !visible() || playing.id !== linesFor)
            return;
        // A touch early, so the line is lit when the singing starts
        const now = playing.time + 0.15;
        let index = lines.findLastIndex(line => line.at <= now);
        if (index !== active) {
            lines[active]?.element.classList.remove("on");
            lines[index]?.element.classList.add("on");
            active = index;
            scroll();
        }
    }

    function scroll() {
        if (performance.now() < handsOffUntil)
            return;
        const element = lines[Math.max(0, active)]?.element;
        if (element)
            box.scrollTo({ top: element.offsetTop - box.clientHeight * 0.3, behavior: calm.matches ? "auto" : "smooth" });
    }

    for (const event of ["wheel", "touchmove"])
        box.addEventListener(event, () => handsOffUntil = performance.now() + 3500, { passive: true });

    // --- Finding the lyrics -----------------------------------------------

    const wanted = () => html.classList.contains("oko-open") && html.classList.contains("oko-want-lyrics");
    const visible = () => html.classList.contains("oko-open") && html.classList.contains("oko-side-lyrics");
    // nowplaying.js opens and closes the side by this: "" (not asked), "looking", "timed" or "none"
    const tell = state => html.dataset.okoLyrics = state;
    let shown = "";
    let pending = "";

    async function look() {
        const side = document.querySelector("ytmusic-player-page #side-panel");
        if (side && !box.isConnected)
            side.append(box);

        const meta = navigator.mediaSession.metadata;
        const playing = okoPlaying();
        if (okoShowingAd()) {
            // Its time says nothing about the song
            if (shown !== "") {
                shown = pending = "";
                show("");
            }
            tell("none");
            return;
        }
        if (!meta?.title || !(playing?.duration > 0))
            return;
        const song = { title: meta.title, artist: meta.artist, album: meta.album, duration: Math.round(playing.duration), id: playing.id };
        const key = JSON.stringify(song);
        if (key !== shown && !["", "looking"].includes(html.dataset.okoLyrics)) {
            show("");
            tell("");
        }
        // Title and length change one after the other: wait until both have settled
        if (key !== pending) {
            pending = key;
            return;
        }
        if (key === shown || !wanted())
            return;
        shown = key;
        tell("looking");
        // null: no answer, because of the network; try again soon
        let text = null;
        for (let i = 0; i < 3 && text === null && key === shown && key === pending; i++) {
            if (i > 0)
                await new Promise(done => setTimeout(done, 3000));
            text = await chrome.runtime.sendMessage({ type: "lyrics", song }).catch(() => null);
        }
        // The song may have changed while waiting
        if (key === shown && key === pending) {
            show(text);
            linesFor = song.id;
            tell(lines.length > 0 ? "timed" : "none");
        }
    }

    show("");
    tell("");
    setInterval(look, 1000);
    setInterval(follow, 100);
    new ResizeObserver(scroll).observe(box);
})();
