// The now playing page: controls under the cover, a cover/video switch, and
// lyrics or the queue on the right. Everything it does goes through the page's
// own buttons, so shuffle, repeat and likes stay in step with YouTube Music.
(() => {
    "use strict";

    const html = document.documentElement;
    const zh = html.lang.toLowerCase().startsWith("zh");
    const say = (chinese, english) => zh ? chinese : english;

    // YouTube Music is shipping two player bars; each line lists new, then old
    const NATIVE = {
        previous: ".ytmusicPlayerControlsPreviousButton button, ytmusic-player-bar .previous-button",
        next: ".ytmusicPlayerControlsNextButton button, ytmusic-player-bar .next-button",
        shuffle: ".ytmusicPlayerControlsShuffleButton button, ytmusic-player-bar .shuffle",
        repeat: ".ytmusicPlayerControlsRepeatButton button, ytmusic-player-bar .repeat",
        like: "ytmusic-miniplayer like-button-view-model button, ytmusic-player-bar .like button, ytmusic-player-bar .like",
        more: ".ytMusicMiniPlayerMenuButton button, ytmusic-player-bar ytmusic-menu-renderer #button button, ytmusic-player-bar ytmusic-menu-renderer yt-button-shape button",
        close: "ytmusic-player-bar .toggle-player-page-button, ytmusic-player .player-minimize-button",
        artist: ".ytmusicTrackInfoByline a, ytmusic-player-bar .byline a"
    };
    const native = name => document.querySelector(NATIVE[name]);
    const press = name => native(name)?.click();

    const ICONS = {
        play: "M7 4.6v14.8c0 .9 1 1.5 1.8 1L20.6 13c.7-.5.7-1.5 0-2L8.8 3.6c-.8-.5-1.8.1-1.8 1Z",
        pause: "M7.2 4h2.6c.7 0 1.2.5 1.2 1.2v13.6c0 .7-.5 1.2-1.2 1.2H7.2c-.7 0-1.2-.5-1.2-1.2V5.200C6 4.500 6.500 4 7.200 4Zm7 0h2.600c.7 0 1.200.5 1.200 1.200v13.600c0 .7-.5 1.200-1.200 1.200h-2.600c-.7 0-1.200-.5-1.200-1.200V5.200c0-.7.5-1.200 1.200-1.200Z",
        next: "M2 6.300v11.400c0 .8.9 1.300 1.600.9l8.400-5.500v4.600c0 .8.900 1.300 1.600.9l8.700-5.700c.6-.4.6-1.300 0-1.700l-8.700-5.800c-.7-.4-1.600 0-1.600.9v4.600L3.600 5.400C2.900 5 2 5.500 2 6.300Z",
        close: "M5.300 8.300a1 1 0 0 1 1.400 0l5.300 5.300 5.300-5.300a1 1 0 1 1 1.400 1.400l-6 6a1 1 0 0 1-1.400 0l-6-6a1 1 0 0 1 0-1.400Z",
        more: "M6 12a1.800 1.800 0 1 1-3.600 0A1.800 1.800 0 0 1 6 12Zm7.800 0a1.800 1.800 0 1 1-3.600 0 1.800 1.800 0 0 1 3.600 0Zm7.800 0a1.800 1.800 0 1 1-3.600 0 1.800 1.800 0 0 1 3.600 0Z"
    };

    // Built by hand: the page does not allow innerHTML
    function icon(name) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        const path = document.createElementNS(svg.namespaceURI, "path");
        path.setAttribute("fill", "currentColor");
        path.setAttribute("d", ICONS[name]);
        svg.append(path);
        return svg;
    }

    function make(tag, className, ...children) {
        const element = document.createElement(tag);
        element.className = className;
        element.append(...children);
        return element;
    }

    function button(className, label, action, ...children) {
        const element = make("button", className, ...children);
        element.type = "button";
        element.title = label;
        element.setAttribute("aria-label", label);
        element.addEventListener("click", action);
        return element;
    }

    function slider(className, label, max) {
        const element = make("input", `oko-slider ${className}`);
        Object.assign(element, { type: "range", min: 0, max, step: "any", value: 0 });
        element.setAttribute("aria-label", label);
        // Arrow keys belong to the slider here, not to the page's shortcuts
        element.addEventListener("keydown", event => event.stopPropagation());
        return element;
    }

    const fill = (element, value, max) => {
        element.value = value;
        element.style.setProperty("--fill", `${max > 0 ? value / max * 100 : 0}%`);
    };

    const clock = seconds => {
        const s = Math.max(0, Math.floor(seconds || 0));
        const minutes = Math.floor(s / 60) % 60;
        const tail = String(s % 60).padStart(2, "0");
        return s >= 3600 ? `${Math.floor(s / 3600)}:${String(minutes).padStart(2, "0")}:${tail}` : `${minutes}:${tail}`;
    };

    const videoElement = () => document.querySelector("video");

    // --- The panel --------------------------------------------------------

    const title = make("div", "oko-title");
    const artist = button("oko-artist", say("前往藝人", "Go to artist"), () => press("artist"));
    const like = button("oko-round", say("喜歡", "Like"), () => press("like"));
    const more = button("oko-round", say("更多", "More"), () => openMenu(), icon("more"));

    const seek = slider("oko-seek", say("播放位置", "Position"), 1);
    const elapsed = make("span", "");
    const remaining = make("span", "");

    const shuffle = button("oko-round", say("隨機播放", "Shuffle"), () => press("shuffle"));
    const previous = button("oko-skip oko-previous", say("上一首", "Previous"), () => press("previous"), icon("next"));
    const play = button("oko-play", say("播放", "Play"), () => {
        const video = videoElement();
        if (video)
            video.paused ? video.play() : video.pause();
    });
    const next = button("oko-skip", say("下一首", "Next"), () => press("next"), icon("next"));
    const repeat = button("oko-round", say("重複播放", "Repeat"), () => press("repeat"));

    const showCover = button("", say("顯示封面", "Show cover"), () => choose("cover"), say("封面", "Cover"));
    const showVideo = button("", say("顯示影片", "Show video"), () => choose("video"), say("影片", "Video"));
    const views = make("div", "oko-switch", showCover, showVideo);
    views.setAttribute("role", "group");
    views.setAttribute("aria-label", say("封面或影片", "Cover or video"));

    const panel = make("div", "oko-own oko-panel",
        make("div", "oko-heading", make("div", "oko-names", title, artist), like, more),
        make("div", "oko-timeline", seek, make("div", "oko-times", elapsed, remaining)),
        make("div", "oko-controls", shuffle, previous, play, next, repeat));

    const showLyrics = button("", say("顯示或關閉歌詞", "Show or hide lyrics"), () => chooseSide("lyrics"), say("歌詞", "Lyrics"));
    const showQueue = button("", say("顯示或關閉待播清單", "Show or hide the queue"), () => chooseSide("queue"), say("待播清單", "Up next"));
    const sides = make("div", "oko-switch oko-sides", showLyrics, showQueue);
    sides.setAttribute("role", "group");
    sides.setAttribute("aria-label", say("歌詞或待播清單", "Lyrics or queue"));

    const top = make("div", "oko-own oko-top",
        button("oko-round oko-close", say("關閉播放頁", "Close"), () => press("close"), icon("close")), views, sides);

    // Lies over the video while the cover is chosen
    const cover = make("img", "oko-own oko-cover");
    cover.alt = "";

    // The page opens its menu next to its own, hidden button; bring it over here
    function openMenu() {
        const place = more.getBoundingClientRect();
        html.style.setProperty("--oko-menu-left", `${Math.round(place.left)}px`);
        html.style.setProperty("--oko-menu-bottom", `${Math.round(innerHeight - place.top + 8)}px`);
        html.classList.add("oko-menu");
        press("more");
    }

    // Any other menu keeps its own place
    document.addEventListener("pointerdown", event => {
        if (!event.target.closest?.("ytmusic-menu-popup-renderer"))
            html.classList.remove("oko-menu");
    }, true);

    // --- Cover or video ---------------------------------------------------

    // The page's own switch changes between a song and its music video. It is
    // off when a track has only one of them; a video can still show its cover.
    const pageSwitch = () => document.querySelector("ytmusic-player-page[has-av-switcher] ytmusic-av-toggle:not([toggle-disabled])");
    let wantCover = false;

    function videoShowing() {
        const picture = document.querySelector("ytmusic-player #song-image");
        return picture !== null && getComputedStyle(picture).display === "none";
    }

    function choose(view) {
        const both = pageSwitch();
        wantCover = view === "cover" && !both;
        if (both)
            both.querySelector(view === "cover" ? ".song-button" : ".video-button")?.click();
        refresh();
        setTimeout(refresh, 400);
    }

    // --- Lyrics or queue --------------------------------------------------

    // Closed until one is chosen. Lyrics stay chosen from song to song: the side
    // closes for a song without them, and opens again for the next one that has them.
    let side = "";

    // The page's own tabs are hidden, but they still decide what it loads
    const tabs = () => document.querySelectorAll("ytmusic-player-page tp-yt-paper-tab");
    const usable = tab => tab !== undefined && tab.getAttribute("aria-disabled") !== "true" && !tab.hasAttribute("disabled");

    // "yes", "no", or "looking" while LRCLIB has not answered (see lyrics.js)
    function lyricsState() {
        const timed = html.dataset.okoLyrics ?? "";
        if (timed === "timed")
            return "yes";
        const tab = tabs()[1];
        const refused = tab?.classList.contains("iron-selected")
            && document.querySelector("ytmusic-player-page #tab-renderer ytmusic-message-renderer") !== null;
        if (timed !== "none")
            return "looking";
        return usable(tab) && !refused ? "yes" : "no";
    }

    function chooseSide(view) {
        if (view === "lyrics" && lyricsState() === "no") {
            // Nothing to open now, but show them when the next song has some
            sayNoLyrics();
            if (side === "")
                side = "lyrics";
        } else {
            side = side === view ? "" : view;
        }
        refresh();
    }

    let quiet = 0;
    function sayNoLyrics() {
        showLyrics.textContent = say("沒有歌詞", "No lyrics");
        clearTimeout(quiet);
        quiet = setTimeout(() => showLyrics.textContent = say("歌詞", "Lyrics"), 2000);
    }

    let hadNone = false;
    function updateSide() {
        const state = lyricsState();
        const open = side === "queue" || (side === "lyrics" && state !== "no");
        html.classList.toggle("oko-want-lyrics", side === "lyrics");
        html.classList.toggle("oko-side", open);
        html.classList.toggle("oko-side-lyrics", open && side === "lyrics");
        showLyrics.setAttribute("aria-pressed", String(open && side === "lyrics"));
        showQueue.setAttribute("aria-pressed", String(open && side === "queue"));

        const none = side === "lyrics" && state === "no";
        if (none && !hadNone && html.classList.contains("oko-open"))
            sayNoLyrics();
        hadNone = none;

        const tab = tabs()[side === "lyrics" ? 1 : 0];
        if (side !== "" && html.classList.contains("oko-open") && usable(tab) && !tab.classList.contains("iron-selected"))
            tab.click();
    }

    // --- Keeping up with the page -----------------------------------------

    // Shows the page's own icon, which also tells repeat-all from repeat-one
    function mirror(element, name, on) {
        const source = native(name);
        element.hidden = !source;
        const drawing = source?.querySelector("svg");
        const shape = drawing?.innerHTML ?? "";
        if (drawing && element.dataset.shape !== shape) {
            element.dataset.shape = shape;
            const copy = drawing.cloneNode(true);
            copy.removeAttribute("style");
            element.replaceChildren(copy);
        }
        element.classList.toggle("on", on);
        element.setAttribute("aria-pressed", String(on));
    }

    const pressed = name => {
        const source = native(name);
        return (source?.querySelector("[aria-pressed]") ?? source)?.getAttribute("aria-pressed") === "true";
    };

    function tick() {
        const video = videoElement();
        if (!video)
            return;
        const playing = okoPlaying();
        const now = playing?.time ?? video.currentTime;
        const length = playing?.duration || (Number.isFinite(video.duration) ? video.duration : 0);
        seek.max = length || 1;
        if (!seek.matches(":active"))
            fill(seek, now, length);
        elapsed.textContent = clock(seek.matches(":active") ? seek.value : now);
        remaining.textContent = length ? `-${clock(length - (seek.matches(":active") ? seek.value : now))}` : "";
        seek.setAttribute("aria-valuetext", `${elapsed.textContent} / ${clock(length)}`);
    }

    function showPlaying() {
        const paused = videoElement()?.paused ?? true;
        if (play.dataset.paused === String(paused))
            return;
        play.dataset.paused = String(paused);
        play.replaceChildren(icon(paused ? "play" : "pause"));
        play.title = paused ? say("播放", "Play") : say("暫停", "Pause");
        play.setAttribute("aria-label", play.title);
        html.classList.toggle("oko-paused", paused);
    }

    function refresh() {
        const page = document.querySelector("ytmusic-player-page");
        const player = document.querySelector("ytmusic-player");
        const main = document.querySelector("ytmusic-player-page #main-panel");
        if (!page || !player || !main)
            return;
        if (!panel.isConnected)
            main.append(panel);
        if (!top.isConnected)
            page.append(top);
        if (!cover.isConnected)
            player.append(cover);

        const meta = navigator.mediaSession.metadata;
        html.classList.toggle("oko-open", document.querySelector("ytmusic-app-layout")?.hasAttribute("player-page-open") ?? false);
        if (meta) {
            title.textContent = title.title = meta.title;
            artist.textContent = [meta.artist, meta.album].filter(Boolean).join(" — ");
            const art = meta.artwork.at(-1)?.src ?? "";
            const large = art.replace(/=w\d+-h\d+.*$|=s\d+.*$/, "=w1000-h1000-l90-rj");
            if (large && cover.getAttribute("src") !== large)
                cover.src = large;
        }

        const isVideo = videoShowing();
        const both = pageSwitch() !== null;
        const showsVideo = isVideo && !(wantCover && !both);
        html.classList.toggle("oko-video", showsVideo);
        html.classList.toggle("oko-over", isVideo && !showsVideo);
        showCover.setAttribute("aria-pressed", String(!showsVideo));
        showVideo.setAttribute("aria-pressed", String(showsVideo));
        showVideo.disabled = !isVideo && !both;
        showVideo.title = showVideo.disabled ? say("這首歌沒有影片", "No video for this song") : say("顯示影片", "Show video");

        const bar = document.querySelector("ytmusic-player-bar");
        mirror(shuffle, "shuffle", bar ? bar.hasAttribute("shuffle-on") : pressed("shuffle"));
        mirror(repeat, "repeat", bar ? !["NONE", "", null].includes(bar.getAttribute("repeat-mode")) : pressed("repeat"));
        mirror(like, "like", pressed("like"));
        more.hidden = !native("more");
        artist.disabled = !native("artist");

        showPlaying();
        tick();
        updateSide();
    }

    seek.addEventListener("input", () => {
        fill(seek, seek.value, Number(seek.max));
        tick();
    });
    seek.addEventListener("change", () => okoSeek(seek.value));

    // Media events do not bubble, but they can be caught on the way down
    document.addEventListener("timeupdate", tick, true);
    for (const event of ["play", "pause", "loadeddata", "durationchange"])
        document.addEventListener(event, refresh, true);
    // The page changes its buttons a moment after a click
    for (const element of [panel, top])
        element.addEventListener("click", () => setTimeout(refresh, 250));
    new MutationObserver(refresh).observe(document.querySelector("ytmusic-app-layout") ?? document.body, { attributes: true, attributeFilter: ["player-page-open"] });
    refresh();
    setInterval(refresh, 1000);
})();
