// Runs as part of the page itself: only there can YouTube Music's player be asked.
// The <video> element is not enough: between songs that follow without a gap its
// clock can run on, or it can already hold the next song. The other scripts read
// the answer from <html data-oko-player>, and send "oko-seek" to jump.
(() => {
    "use strict";

    const html = document.documentElement;
    const player = () => document.getElementById("movie_player");

    function report() {
        const p = player();
        if (!p?.getVideoData || !p.getCurrentTime)
            return;
        const data = p.getVideoData() ?? {};
        html.dataset.okoPlayer = JSON.stringify({
            id: data.video_id ?? "",
            time: p.getCurrentTime() || 0,
            duration: p.getDuration() || 0,
            // For finding faults: what the element says
            element: document.querySelector("video")?.currentTime ?? 0
        });
    }

    document.addEventListener("oko-seek", event => {
        const time = Number(event.detail);
        if (Number.isFinite(time))
            player()?.seekTo?.(time, true);
        report();
    });
    setInterval(report, 100);
})();
