// Two buttons in the top bar: empty this Chrome profile's cache, and open the page
// where the okoPlayer extension is managed. The login and settings are not touched.
(() => {
    "use strict";

    const zh = document.documentElement.lang.toLowerCase().startsWith("zh");
    const say = (chinese, english) => zh ? chinese : english;
    const TRASH = "M9.5 3a1 1 0 0 0-1 1v1H5a1 1 0 0 0 0 2h.6l.8 11.700A2.500 2.500 0 0 0 8.900 21h6.200a2.500 2.500 0 0 0 2.500-2.300L18.400 7h.6a1 1 0 1 0 0-2h-3.500V4a1 1 0 0 0-1-1h-5Zm-1.900 4h8.800l-.8 11.500a.5.5 0 0 1-.5.5H8.900a.5.5 0 0 1-.5-.5L7.600 7Zm2.900 2.500a.9.9 0 0 0-.9.9v5.200a.9.9 0 0 0 1.800 0v-5.200a.9.9 0 0 0-.9-.9Zm3 0a.9.9 0 0 0-.9.9v5.200a.9.9 0 0 0 1.800 0v-5.200a.9.9 0 0 0-.9-.9Z";
    const CHECK = "M20.200 6.300a1.200 1.200 0 0 1 0 1.700l-9.600 9.700a1.200 1.200 0 0 1-1.700 0l-5-5a1.200 1.200 0 1 1 1.700-1.700l4.100 4.200 8.800-8.900a1.200 1.200 0 0 1 1.700 0Z";
    const PUZZLE = "M20.500 11H19V7a2 2 0 0 0-2-2h-4V3.500a2.500 2.500 0 0 0-5 0V5H4a2 2 0 0 0-2 2v3.800h1.500a2.700 2.700 0 0 1 0 5.400H2V20a2 2 0 0 0 2 2h3.800v-1.500a2.700 2.700 0 0 1 5.400 0V22H17a2 2 0 0 0 2-2v-4h1.500a2.500 2.500 0 0 0 0-5Z";

    // Built by hand: the page does not allow innerHTML
    function make(id, action) {
        const button = document.createElement("button");
        button.id = id;
        button.className = "oko-bar-button";
        button.type = "button";
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("width", "22");
        svg.setAttribute("aria-hidden", "true");
        const path = document.createElementNS(svg.namespaceURI, "path");
        path.setAttribute("fill", "currentColor");
        svg.append(path);
        button.append(svg);
        button.addEventListener("click", action);
        const show = (shape, label) => {
            path.setAttribute("d", shape);
            button.title = label;
            button.setAttribute("aria-label", label);
        };
        return { button, show };
    }

    const clean = make("oko-clean", async () => {
        clean.button.disabled = true;
        // Fails after the extension was reloaded; this page needs a reload too
        const done = await chrome.runtime.sendMessage({ type: "clean" }).catch(() => false);
        clean.button.classList.toggle("done", done === true);
        if (done)
            clean.show(CHECK, say("已清除暫存檔", "Temporary files cleared"));
        else
            clean.show(TRASH, say("清除失敗，請重新整理頁面", "Could not clear, reload the page"));
        setTimeout(ready, 2500);
    });
    function ready() {
        clean.button.disabled = false;
        clean.button.classList.remove("done");
        clean.show(TRASH, say("清除暫存檔", "Clear temporary files"));
    }
    ready();

    const manage = make("oko-manage", () => chrome.runtime.sendMessage({ type: "extensions" }).catch(() => {}));
    manage.show(PUZZLE, say("管理擴充功能", "Manage the extension"));

    const place = () => {
        const actions = document.querySelector("ytmusic-nav-bar #right-content");
        if (actions && !clean.button.isConnected)
            actions.prepend(manage.button, clean.button);
    };
    place();
    setInterval(place, 1000);
})();
