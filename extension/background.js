// Passes the current track from the page to the Discord helper (host/okoplayer_host.py)
"use strict";

importScripts("singers.js", "match.js");

const HOST = "com.okowa.okoplayer";
const pages = new Set();
let helper = null;
let state = "off";
// The track to show, and the page it came from
let current = null;
let owner = null;

async function settings() {
    const { clientId = "", enabled = true } = await chrome.storage.local.get(["clientId", "enabled"]);
    return { clientId, enabled, configured: /^\d{17,20}$/.test(clientId) };
}

async function announce() {
    const { enabled, configured } = await settings();
    for (const page of pages)
        page.postMessage({ enabled, configured, state });
    chrome.runtime.sendMessage({ type: "state", state }).catch(() => {});
}

function setState(next) {
    if (next === state)
        return;
    state = next;
    announce();
}

function openHelper() {
    helper = chrome.runtime.connectNative(HOST);
    helper.onMessage.addListener(message => setState(message.state));
    helper.onDisconnect.addListener(() => {
        console.warn("okoPlayer helper:", chrome.runtime.lastError?.message ?? "closed");
        helper = null;
        setState("error");
    });
}

function closeHelper() {
    // The helper clears the Discord status when its input closes
    helper?.disconnect();
    helper = null;
    setState("off");
}

async function send() {
    const { clientId, enabled, configured } = await settings();
    if (!enabled || !configured) {
        closeHelper();
        return;
    }
    if (!helper) {
        if (!current)
            return;
        openHelper();
    }
    helper.postMessage({ clientId, track: current });
}

chrome.runtime.onConnect.addListener(page => {
    pages.add(page);
    announce();
    page.onMessage.addListener(async message => {
        if (message.type === "track") {
            // With two windows open, one that is playing wins over one that is not
            if (message.track?.playing || page === owner || !owner) {
                owner = page;
                current = message.track && { ...message.track, at: Date.now() };
                send();
            }
        } else if (message.type === "toggle") {
            const { enabled, configured } = await settings();
            // Nothing to turn off while it cannot connect: the settings say what is wrong
            if (!configured || (enabled && state === "error"))
                chrome.runtime.openOptionsPage();
            else
                await chrome.storage.local.set({ enabled: !enabled });
        } else if (message.type === "settings") {
            chrome.runtime.openOptionsPage();
        }
    });
    page.onDisconnect.addListener(() => {
        pages.delete(page);
        if (page === owner) {
            owner = null;
            current = null;
            if (helper)
                send();
        }
    });
});

chrome.storage.onChanged.addListener(changes => {
    // A different application needs a new connection
    if (changes.clientId)
        closeHelper();
    send();
    announce();
});

// --- Timed lyrics ---------------------------------------------------------

// LRCLIB is told the title, artist, album and length of the song, nothing else
async function askLyrics(path, query) {
    const answer = await fetch(`https://lrclib.net/api/${path}?${new URLSearchParams(query)}`, {
        credentials: "omit",
        signal: AbortSignal.timeout(path === "get" ? 5000 : 10000)
    });
    if (answer.status === 404)
        return null;
    // Too busy, or asked too often: not the same as having no lyrics
    if (!answer.ok)
        throw new Error(`LRCLIB: ${answer.status}`);
    return answer.json();
}

// The text, "" when there is none for this song, or null when LRCLIB did not answer
async function findLyrics(song) {
    let failed = false;
    // One slow or failed answer must not lose the others
    const ask = (path, query) => askLyrics(path, query).catch(() => {
        failed = true;
        return null;
    });
    const exact = await ask("get", { track_name: song.title, artist_name: song.artist, album_name: song.album, duration: song.duration });
    let best = okoMatch.choose(song, exact && [exact]);
    if (!best) {
        const title = okoMatch.searchTitle(song);
        const artist = okoMatch.searchArtist(song);
        const lists = await Promise.all([
            ask("search", { track_name: title, artist_name: artist }),
            ask("search", { q: `${title} ${artist}` }),
            ...okoMatch.otherNames(song).map(name => ask("search", { q: `${title} ${name}` }))
        ]);
        best = okoMatch.choose(song, lists.flatMap(list => list ?? []));
    }
    return best?.syncedLyrics ?? (failed ? null : "");
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === "state?") {
        reply({ state });
    } else if (message.type === "lyrics") {
        findLyrics(message.song).then(reply, error => {
            console.warn("okoPlayer lyrics:", error.message);
            reply(null);
        });
        return true;
    } else if (message.type === "extensions") {
        chrome.windows.create({ url: `chrome://extensions/?id=${chrome.runtime.id}`, type: "normal" });
    } else if (message.type === "clean") {
        // Caches only: cookies hold the login, and other storage holds downloaded songs
        chrome.browsingData.remove({}, { cache: true, cacheStorage: true }).then(() => reply(true), error => {
            console.warn("okoPlayer cleanup:", error.message);
            reply(false);
        });
        return true;
    }
});

// After an update the open player still runs the old scripts, cut off from this one
chrome.runtime.onInstalled.addListener(async () => {
    for (const tab of await chrome.tabs.query({ url: "https://music.youtube.com/*" }))
        chrome.tabs.reload(tab.id);
});
