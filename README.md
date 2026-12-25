# okoPlayer

YouTube Music 的獨立播放器視窗，換上簡潔的介面，並能在 Discord 顯示正在聽的歌。

播放、登入和媒體庫都由官方網頁處理。okoPlayer 不會下載音樂，也不會讀取你的密碼或 Cookie。

## 需要

- Linux 和 Google Chrome 120 以上
- `openssl`（打包時簽章）、Python 3（Discord 狀態）

目前只在 Arch Linux 上用過。

## 安裝

1. 執行 `./install.sh`。它會打包擴充功能，並把 okoPlayer 加進應用程式選單。
2. 開啟 okoPlayer，按 `Ctrl+N` 開新視窗，前往 `chrome://extensions`，開啟右上角的「開發人員模式」。
3. 把 `dist/okoplayer.crx` 從檔案管理員拖進那個頁面，按「新增擴充功能」。
4. 關閉該視窗，回到 okoPlayer 登入 Google 帳號。

之後按右上角的拼圖圖示，就能開啟擴充功能頁。

## 更新

1. 提高 `extension/manifest.json` 裡的 `version`，再執行 `./pack.sh`。
2. 按 okoPlayer 右上角的拼圖圖示，把新的 `dist/okoplayer.crx` 拖進去。播放器會自己重新整理。

打包用的私鑰在 `~/.local/share/okoplayer/signing-key.pem`。不要分享或上傳它；弄丟的話擴充功能會換 ID，要重新執行 `./install.sh`，並移除舊的擴充功能。

開發時也可以用「載入未封裝項目」直接載入 `extension` 資料夾，但 ID 不同，Discord 狀態不會動作。不要和打包版同時啟用。

## 設定檔

okoPlayer 使用自己的 Chrome 設定檔（`~/.local/share/okoplayer`），所以系統會把它當成獨立的播放器，不會被其他 Chrome 分頁蓋掉。登入資料也存在那裡。

移除：`./install.sh --remove`。

## 歌詞

逐句歌詞的時間來自 [LRCLIB](https://lrclib.net)。打開播放頁的歌詞時，會把歌名、歌手、專輯和歌曲長度傳給它，不會傳送帳號資料。
找不到同一個版本的歌詞時，會顯示 YouTube Music 原本的歌詞；兩邊都沒有時，側邊會關閉，封面或影片置中。
側邊預設關閉，用右上角的「歌詞」和「待播清單」開關。點一句歌詞可以跳到那個時間。

## 清除暫存檔

按右上角的垃圾桶圖示，會清除這個 Chrome 設定檔的快取。登入和設定會保留。

## Discord 狀態

每個人使用自己的 Application ID：

1. 在 [Discord 開發者頁面](https://discord.com/developers/applications)按 New Application，名稱填 okoPlayer。這個名稱會顯示在你的狀態上。
2. 複製 General Information 裡的 Application ID。
3. 按 okoPlayer 右上角的 Discord 圖示，貼到設定頁。會自動儲存。

之後按同一個圖示就能開關，**按右鍵**可以再開設定頁換 ID。
Application ID 是公開資訊。這裡用不到 Bot Token 或 Client Secret，不要貼上來。

暫停、播放廣告或關閉 okoPlayer 時，狀態會自動清除。

## 檔案

| 路徑 | 用途 |
|---|---|
| `extension/style.css` | 介面外觀 |
| `extension/content.js` | 封面光線，並讀取目前播放的歌曲 |
| `extension/nowplaying.js` | 播放頁：控制區、封面／影片切換、歌詞或待播清單 |
| `extension/home.js` | 首頁：大標題，第一排推薦用大封面 |
| `extension/lyrics.js` | 跟著歌曲時間逐句亮起的歌詞 |
| `extension/match.js` | 判斷歌詞是不是同一首歌，測試：`node tests/test_match.js` |
| `extension/tools.js` | 清除暫存檔和管理擴充功能的按鈕 |
| `extension/page.js` | 向 YouTube Music 的播放器問目前的時間和長度 |
| `extension/background.js` | 把歌曲交給 Discord 轉接程式 |
| `extension/options.*` | Discord 設定頁 |
| `host/okoplayer_host.py` | 和本機的 Discord 溝通 |
| `assets/okoplayer.svg` | 圖示，`extension/icons` 和 `assets/discord.png` 由它產生 |
| `okoplayer` | 啟動程式 |
| `pack.sh` | 把 `extension` 打包成 `dist/okoplayer.crx` |
| `install.sh` | 安裝，`--remove` 移除 |
| `tests/test_host.py` | 轉接程式的測試：`python3 tests/test_host.py` |

YouTube Music 改版後介面可能會跑掉，通常只需要調整 `style.css` 裡的元件名稱。

## 聲明

這是個人專案，和 YouTube、Google、Apple、Discord 都沒有關係。
