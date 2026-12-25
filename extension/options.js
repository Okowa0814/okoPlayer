"use strict";

const enabled = document.getElementById("enabled");
const clientId = document.getElementById("client-id");
const status = document.getElementById("state");

const texts = {
    connected: "已連上 Discord。",
    "no-discord": "找不到 Discord，開啟後會自動連上。",
    error: "連不上輔助程式或 ID 不正確。請檢查 ID，並重新執行 install.sh。",
    off: "已儲存。開始播放後就會顯示。"
};

function show(state) {
    const id = clientId.value.trim();
    if (id === "")
        status.textContent = "";
    else if (!/^\d{17,20}$/.test(id))
        status.textContent = "Application ID 應該是 17 到 20 位數字。";
    else
        status.textContent = enabled.checked ? texts[state] ?? "" : "已關閉。";
}

async function refresh() {
    const { state } = await chrome.runtime.sendMessage({ type: "state?" });
    show(state);
}

chrome.storage.local.get(["clientId", "enabled"]).then(saved => {
    clientId.value = saved.clientId ?? "";
    enabled.checked = saved.enabled ?? true;
    refresh();
});

enabled.addEventListener("change", () => chrome.storage.local.set({ enabled: enabled.checked }).then(refresh));
clientId.addEventListener("input", () => chrome.storage.local.set({ clientId: clientId.value.trim() }).then(refresh));
chrome.runtime.onMessage.addListener(message => {
    if (message.type === "state")
        show(message.state);
});
