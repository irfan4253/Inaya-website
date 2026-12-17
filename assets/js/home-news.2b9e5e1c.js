/* home-news.js — the news feed «فهرس ومسرح» ; see the NEWS block of pages/home.css. */
(function () {
    "use strict";

    const root = document.querySelector(".nf[data-news-feed]");
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gsap = reduced ? null : window.gsap || null;
    root.setAttribute("data-js", "");

    const layout = root.querySelector(".nf-layout");
    const rows = Array.from(root.querySelectorAll(".nf-row"));
    if (!layout || rows.length === 0) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const rtl = (document.documentElement.getAttribute("dir") || "rtl") === "rtl";
    const hiddenFromStart = rtl ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)";
    const svg = (tag, attrs) => {
        const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
        for (const key in attrs) node.setAttribute(key, attrs[key]);
        return node;
    };

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const itemOf = (row) => row.querySelector("[data-news-id]");
    const textOf = (node) => (node ? node.textContent.replace(/\s+/g, " ").trim() : "");

    /* skeleton until each photo in scope has decoded (script-only state) */
    function loadState(scope) {
        scope.querySelectorAll(".nf-media img").forEach((img) => {
            const media = img.closest(".nf-media");
            if (media.classList.contains("is-loaded")) return;
            const done = () => {
                media.classList.remove("is-pending");
                media.classList.add("is-loaded");
            };
            if (img.complete && img.naturalWidth > 0) return done();
            media.classList.add("is-pending");
            img.addEventListener(
                "load",
                () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(done),
                { once: true },
            );
            img.addEventListener("error", done, { once: true });
        });
    }

    function picturesOf(row) {
        const template = row.querySelector("template.nf-frames");
        return template ? Array.from(template.content.querySelectorAll("picture")) : [];
    }
    function clonePicture(picture, sizes) {
        const copy = picture.cloneNode(true);
        if (sizes) copy.querySelectorAll("source, img").forEach((node) => node.setAttribute("sizes", sizes));
        copy.querySelector("img").setAttribute("loading", "eager");
        return copy;
    }

    let stage = null;
    let progress = null;
    let marker = null;
    let active = null;

    function buildStage() {
        const column = el("div", "nf-stage-col");
        stage = el("div", "nf-stage");
        stage.setAttribute("aria-hidden", "true");
        stage.inert = true;
        progress = el("span", "nf-progress");
        progress.append(el("span"));
        stage.append(progress);
        column.append(stage);
        layout.prepend(column);
        marker = el("span", "nf-marker");
        marker.setAttribute("aria-hidden", "true");
    }

    function layerFor(row) {
        const item = itemOf(row);
        const layer = el("div", "nf-layer");
        layer.dataset.id = item.dataset.newsId;
        const pictures = picturesOf(row);
        const shot = el("div", "nf-shot nf-media");
        if (pictures[0]) shot.append(clonePicture(pictures[0]));
        layer.append(shot, el("div", "nf-scrim"));
        if (item.dataset.kind === "video") {
            const play = el("span", "nf-play");
            play.setAttribute("aria-hidden", "true");
            play.append(svg("svg", { viewBox: "0 0 24 24", width: "24", height: "24" }));
            play.firstChild.append(svg("path", { d: "M8 5.5v13l11-6.5z", fill: "currentColor" }));
            layer.append(play);
        }

        const caption = el("div", "nf-caption");
        caption.append(el("p", "nf-cap-title", textOf(item.querySelector(".nf-title"))));
        const text = textOf(item.querySelector(".nf-excerpt, .nf-text p"));
        if (text) caption.append(el("p", "nf-cap-text", text));
        if (pictures.length > 1) {
            const strip = el("div", "nf-strip");
            pictures.slice(0, 4).forEach((picture) => {
                const cell = el("span", "nf-media");
                cell.append(clonePicture(picture, "72px"));
                strip.append(cell);
            });
            caption.append(strip);
        }
        layer.append(caption);
        return layer;
    }

    function activate(row) {
        if (!stage || row === active) return;
        const previous = active;
        active = row;
        rows.forEach((candidate) => candidate.classList.toggle("is-active", candidate === row));
        stage.dataset.active = itemOf(row).dataset.newsId;

        /* the marker glides to the new row (a hand-rolled FLIP) */
        const from = marker.isConnected ? marker.getBoundingClientRect().top : null;
        row.append(marker);
        if (gsap && from !== null) {
            gsap.fromTo(
                marker,
                { y: from - marker.getBoundingClientRect().top },
                { y: 0, duration: 0.45, ease: "power3.inOut" },
            );
        }

        /* one layer in, the previous one out; never more than two */
        const layers = Array.from(stage.querySelectorAll(".nf-layer"));
        layers.slice(0, -1).forEach((layer) => layer.remove());
        const outgoing = layers[layers.length - 1] || null;
        const layer = layerFor(row);
        stage.insertBefore(layer, progress);
        loadState(layer);
        const bar = progress.firstElementChild;
        const done = (rows.indexOf(row) + 1) / rows.length;

        if (!gsap) {
            if (outgoing) outgoing.remove();
            bar.style.transform = `scaleX(${done})`;
            return;
        }
        gsap.to(bar, { scaleX: done, duration: 0.6, ease: "power3.out" });
        gsap.fromTo(
            layer,
            { clipPath: previous ? hiddenFromStart : "inset(0% 0% 0% 0%)" },
            { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "power3.inOut" },
        );
        gsap.from(layer.querySelector(".nf-caption").children, {
            y: 24,
            opacity: 0,
            duration: 0.5,
            stagger: 0.06,
            delay: 0.15,
        });
        /* idle: one slow drift after each change, then rest (WCAG 2.2.2: < 5 s) */
        const img = layer.querySelector(".nf-shot img");
        if (img) gsap.fromTo(img, { scale: 1 }, { scale: 1.04, duration: 4.8, ease: "none", delay: 0.4 });
        if (outgoing) {
            gsap.to(outgoing, {
                scale: 0.96,
                opacity: 0.4,
                duration: 0.7,
                ease: "power3.inOut",
                onComplete: () => outgoing.remove(),
            });
        }
    }

    /* ---------- activation sources ---------- */
    let intent = 0;
    let focusedAt = -Infinity;
    rows.forEach((row) => {
        row.addEventListener("pointerenter", () => {
            window.clearTimeout(intent);
            intent = window.setTimeout(() => activate(row), 120);
        });
        row.addEventListener("pointerleave", () => window.clearTimeout(intent));
        row.addEventListener("focusin", () => {
            focusedAt = performance.now();
            activate(row);
        });
    });

    /* Scroll: the last row whose top passed the middle line, read from rects
       per frame (an IntersectionObserver misses rows a jump skips; page
       offsets go stale under content-visibility). Only a change activates,
       so hover/focus hold the stage. Far above the feed the stage rewinds to
       the first row, far below it holds the last — but nothing loads before
       the reader first comes near. */
    let frame = 0;
    let reading = null;
    function pick() {
        frame = 0;
        if (performance.now() - focusedAt < 600) return;
        const vh = window.innerHeight;
        const box = layout.getBoundingClientRect();
        const far = box.top > vh * 2 ? rows[0] : box.bottom < -vh * 1.5 ? rows[rows.length - 1] : null;
        if (far && !active) return;
        let row = far || rows[0];
        if (!far) {
            for (const candidate of rows) {
                if (candidate.getBoundingClientRect().top > vh / 2) break;
                row = candidate;
            }
        }
        if (row === reading) return;
        reading = row;
        activate(row);
    }
    const onScroll = () => {
        if (!frame) frame = window.requestAnimationFrame(pick);
    };

    function enable() {
        if (!stage) buildStage();
        root.classList.add("is-staged");
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll, { passive: true });
        reading = null;
        pick();
    }

    function disable() {
        root.classList.remove("is-staged");
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
    }

    const apply = () => (wide.matches ? enable() : disable());
    wide.addEventListener("change", apply);
    apply();
    loadState(root);

    /* ---------- narrow: carousel progress ---------- */
    const list = root.querySelector(".nf-list");
    const bar = root.querySelector(".nf-track span");
    if (list && bar) {
        let tick = 0;
        const update = () => {
            tick = 0;
            const max = list.scrollWidth - list.clientWidth;
            const seen = max > 0 ? Math.abs(list.scrollLeft) / max : 1;
            const visible = list.clientWidth / list.scrollWidth;
            bar.style.transform = `scaleX(${Math.min(1, visible + seen * (1 - visible))})`;
        };
        list.addEventListener(
            "scroll",
            () => {
                if (!tick) tick = window.requestAnimationFrame(update);
            },
            { passive: true },
        );
        update();
    }
})();
