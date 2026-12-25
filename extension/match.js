// Decides which lyrics belong to a song. Wrong lyrics are worse than none, so title,
// artist and length must all fit. Used by background.js; tested by tests/test_match.js.
"use strict";

globalThis.okoMatch = (() => {
    const EXTRA = /\b(?:official|music|lyrics?|video|audio|visuali[sz]er|mv|m\/v|pv|hd|4k|full|ver|version|original|song)\b|歌ってみた|オリジナル曲|オリジナル/gi;
    const SPLIT = /\s*(?:,|、|&|＆|×|\/|／|\bfeat\.?|\bft\.?|\band\b|및)\s*/i;

    // Letters and digits only, without case or width
    const plain = text => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

    // The names a title may go by: "YOASOBI「アイドル」 Official Music Video" is "アイドル",
    // "【original】flower rhapsody / さくらみこ" is "flower rhapsody"
    function names(title) {
        const quoted = [...title.matchAll(/[「『](.+?)[」』]/g)].map(match => match[1]);
        const bare = title.replace(/[(（[［【〔].*?[)）\]］】〕]/g, " ").replace(/[「『].*?[」』]/g, " ");
        const parts = quoted.length > 0 ? quoted : [bare, ...bare.split(/\s+[-–—|｜/／]\s+|[/／|｜]/)];
        const tidy = parts.map(part => part.replace(EXTRA, " ").replace(/\s+/g, " ").trim()).filter(part => plain(part) !== "");
        return [...new Set(tidy.length > 0 ? tidy : [title.trim()])];
    }

    const artists = text => text.split(SPLIT).map(plain).filter(name => name.length > 1);

    // Which take it is: these have other words or timing than the plain song
    const take = title => ["remix", "live", "acoustic", "instrumental", "karaoke", "inst", "cover"]
        .filter(word => new RegExp(`\\b${word}\\b`, "i").test(title)).join();

    function sameArtist(song, found) {
        const wanted = artists(song.artist);
        const given = artists(found.artistName);
        // Some entries have title and artist mixed up in one field
        const everything = plain(`${found.artistName} ${found.trackName}`);
        return wanted.some(name => everything.includes(name) || given.some(other => name.includes(other)));
    }

    function sameTitle(song, found) {
        const known = new Set(artists(song.artist));
        const wanted = names(song.title).map(plain).filter(name => !known.has(name));
        const given = names(found.trackName).map(plain);
        return wanted.some(name => given.includes(name));
    }

    // The best of a list from LRCLIB, or null
    function choose(song, list) {
        const off = found => Math.abs(found.duration - song.duration);
        return (list ?? [])
            .filter(found => found.syncedLyrics && off(found) <= 2 && sameTitle(song, found)
                && sameArtist(song, found) && take(song.title) === take(found.trackName))
            .sort((a, b) => off(a) - off(b))[0] ?? null;
    }

    // What to search for: the title without the artist in it
    function searchTitle(song) {
        const known = new Set(artists(song.artist));
        return names(song.title).filter(name => !known.has(plain(name))).sort((a, b) => a.length - b.length)[0] ?? song.title;
    }

    const searchArtist = song => song.artist.split(SPLIT)[0] || song.artist;

    return { choose, searchTitle, searchArtist };
})();
