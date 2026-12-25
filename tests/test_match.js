// Run with: node tests/test_match.js
require("../extension/singers.js");
require("../extension/match.js");
const { choose, searchTitle, otherNames } = globalThis.okoMatch;
const assert = require("node:assert");

const entry = (trackName, artistName, duration) => ({ trackName, artistName, duration, syncedLyrics: "[00:01.00] x" });
const song = (title, artist, duration) => ({ title, artist, album: "", duration });
const pick = (wanted, ...list) => choose(wanted, list)?.trackName ?? null;

const rhapsody = song("flower rhapsody", "さくらみこ", 248);
assert.equal(pick(rhapsody, entry("にゃっはろーわーるど!!!", "さくらみこ", 248)), null, "another song of the same length");
assert.equal(pick(rhapsody, entry("にゃっはろーわーるど!!!", "さくらみこ", 248), entry("flower rhapsody", "さくらみこ", 249)), "flower rhapsody");
assert.equal(pick(rhapsody, entry("flower rhapsody", "さくらみこ", 265)), null, "another recording");
assert.equal(pick(rhapsody, entry("flower rhapsody", "someone else", 248)), null, "another artist");
assert.equal(pick(song("【original】flower rhapsody / さくらみこ", "Miko Ch. さくらみこ", 248), entry("flower rhapsody", "さくらみこ", 248)), "flower rhapsody");
assert.equal(pick(song("YOASOBI「アイドル」 Official Music Video", "Ayase / YOASOBI", 225), entry("群青", "YOASOBI", 225), entry("アイドル", "YOASOBI", 226)), "アイドル");
assert.equal(pick(song("海闊天空", "BEYOND", 325), entry("海闊天空", "Beyond", 326)), "海闊天空");
assert.equal(pick(song("黃昏 - Huang Hun (Sunset)", "Steve Chou", 344), entry("黃昏", "Steve Chou", 344)), "黃昏");
assert.equal(pick(song("Hello", "Adele", 295), entry("Hello (Live)", "Adele", 295)), null, "a live take");
assert.equal(pick(song("Hello", "Adele", 295), entry("Hello Again", "Adele", 295)), null, "a longer title");
assert.equal(searchTitle(song("YOASOBI「アイドル」 Official Music Video", "YOASOBI", 225)), "アイドル");
assert.equal(searchTitle(song("さくらみこ - サクラカゼ", "さくらみこ", 234)), "サクラカゼ");

// One singer, several names
for (const [mine, theirs] of [["さくらみこ", "Sakura Miko"], ["Sakura Miko", "さくらみこ"], ["SakuraMiko", "さくらみこ"], ["さくらみこ", "Miko Sakura"],
    ["Miko Ch. さくらみこ", "Sakura Miko"], ["Hoshimachi Suisei", "星街すいせい"], ["Taylor Swift", "Swift Taylor"], ["さくらみこ", "Sakura Miko × Usada Pekora"]])
    assert.equal(pick(song("サクラカゼ", mine, 234), entry("サクラカゼ", theirs, 234)), "サクラカゼ", `${mine} is ${theirs}`);
assert.equal(pick(song("サクラカゼ", "さくらみこ", 234), entry("サクラカゼ", "Hoshimachi Suisei", 234)), null, "another singer");
assert.equal(pick(song("サクラカゼ", "Sakura Miko", 234), entry("another song", "さくらみこ", 234)), null, "her other song");
assert.equal(searchTitle(song("サクラカゼ / Sakura Miko", "さくらみこ", 234)), "サクラカゼ");
assert.deepEqual(otherNames(song("サクラカゼ", "Sakura Miko", 234)), ["さくらみこ"]);
assert.deepEqual(otherNames(song("Hello", "Adele", 295)), []);
console.log("match: all checks passed");
