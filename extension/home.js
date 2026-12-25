// The home page: a large heading, and the first row of recommendations as big covers.
(() => {
    "use strict";

    const html = document.documentElement;

    function refresh() {
        const home = location.pathname === "/";
        html.classList.toggle("oko-home", home);
        if (!home)
            return;

        // The heading is the page's own word for Home, in the user's language
        const name = document.querySelector("ytmusic-guide-entry-renderer .title")?.textContent.trim();
        if (name)
            html.style.setProperty("--oko-home-title", JSON.stringify(name));

        const shelves = [...document.querySelectorAll("ytmusic-browse-response ytmusic-carousel-shelf-renderer")];
        const first = shelves.find(shelf => shelf.offsetHeight > 0
            && shelf.querySelector("ytmusic-responsive-list-item-renderer, ytmusic-two-row-item-renderer"));
        for (const shelf of shelves)
            shelf.classList.toggle("oko-picks", shelf === first);

        // Line the heading up with the rows below it
        const row = first?.querySelector("#items");
        const list = first?.closest("ytmusic-section-list-renderer");
        if (row && list) {
            const inset = row.getBoundingClientRect().left - list.getBoundingClientRect().left;
            html.style.setProperty("--oko-home-inset", `${Math.max(0, Math.round(inset))}px`);
        }

        // Rows of songs come with tiny covers
        for (const image of first?.querySelectorAll("ytmusic-responsive-list-item-renderer img, ytmusic-two-row-item-renderer img") ?? []) {
            const large = image.src
                .replace(/(googleusercontent\.com|ggpht\.com)(\/.*)(=w\d+-h\d+.*|=s\d+.*)$/, "$1$2=w544-h544-l90-rj");
            if (large !== image.src)
                image.src = large;
        }
    }

    refresh();
    setInterval(refresh, 800);
})();
