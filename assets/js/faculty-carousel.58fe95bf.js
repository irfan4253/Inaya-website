/**
 * src/scripts/faculty-carousel.js — (P10 variant B, owner 2026-11-29):
 * the faculty card slider. Without JS the row still scrolls and snaps (swipe,
 * trackpad, keyboard on the focusable track). This script:
 *   - reveals the two arrows; each press moves one screenful of whole cards
 *     (direction-aware: in RTL "next" scrolls toward the left);
 *   - builds one page dot per screenful (a real button, aria-current on the
 *     active one) and keeps it in sync while scrolling;
 *   - disables an arrow at its end;
 *   - marks the cards mostly in view (`is-on`) so the CSS can shrink the
 *     ones at the edges slightly, and plays a staggered entrance the first time the slider
 *     enters the viewport (`is-in`).
 * Motion is CSS-only and switched off under prefers-reduced-motion; the
 * scroll itself then jumps instead of gliding. Ships on staging, or in
 * production only once the client picks variant B.
 */
(() => {
    const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    for (const root of document.querySelectorAll("[data-faculty-carousel]")) {
        const track = root.querySelector(".fac-track");
        const prev = root.querySelector(".fac-prev");
        const next = root.querySelector(".fac-next");
        const dotsBox = root.querySelector(".fc-dots");
        const cards = [...root.querySelectorAll(".fac-slide")];
        if (!track || !prev || !next || !dotsBox || cards.length === 0) continue;

        const pageLabel = root.getAttribute("data-page-label") || "";
        const sign = () => (getComputedStyle(track).direction === "rtl" ? -1 : 1);
        const gap = () => parseFloat(getComputedStyle(track.firstElementChild).columnGap) || 0;
        // One screenful, rounded down to whole cards.
        const step = () => {
            const size = cards[0].getBoundingClientRect().width + gap();
            return Math.max(1, Math.floor((track.clientWidth + gap()) / size)) * size;
        };
        const maxOffset = () => Math.max(0, track.scrollWidth - track.clientWidth);
        const offset = () => Math.abs(track.scrollLeft);
        const scrollToOffset = (value) =>
            track.scrollTo({ left: sign() * value, behavior: reduce() ? "auto" : "smooth" });

        let dots = [];
        const buildDots = () => {
            const pages = maxOffset() <= 1 ? 1 : Math.ceil(maxOffset() / step() - 0.05) + 1;
            if (pages === dots.length) return;
            dotsBox.replaceChildren();
            dots = Array.from({ length: pages }, (_, index) => {
                const dot = document.createElement("button");
                dot.type = "button";
                dot.className = "fc-dot";
                dot.setAttribute("aria-label", `${pageLabel} ${index + 1}`);
                dot.setAttribute("aria-controls", track.id);
                dot.addEventListener("click", () => scrollToOffset(Math.min(index * step(), maxOffset())));
                dotsBox.append(dot);
                return dot;
            });
            dotsBox.hidden = pages <= 1;
        };

        const update = () => {
            const at = offset();
            const max = maxOffset();
            prev.disabled = at <= 1;
            next.disabled = at >= max - 1;
            const active = at >= max - 1 ? dots.length - 1 : Math.round(at / step());
            dots.forEach((dot, index) => {
                if (index === active) dot.setAttribute("aria-current", "true");
                else dot.removeAttribute("aria-current");
            });
        };

        let frame = 0;
        const onScroll = () => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                update();
            });
        };

        prev.addEventListener("click", () => scrollToOffset(Math.max(0, offset() - step())));
        next.addEventListener("click", () => scrollToOffset(Math.min(maxOffset(), offset() + step())));
        track.addEventListener("scroll", onScroll, { passive: true });

        /* SEO-07 (Lighthouse): everything that measures layout waits until
           the slider is within 600 px of the viewport. Run at load, these reads
           forced extra full-page layouts on the program pages (two long tasks,
           ~250 ms of blocking time with a 4× CPU throttle); the slider sits far
           below the fold, so it is still set up before anyone sees it. */
        const measure = () => {
            // Re-measure on any size change — including the staging review
            // wrapper going from hidden (0 px) to shown.
            const remeasure = () => {
                buildDots();
                update();
            };
            if ("ResizeObserver" in window) new ResizeObserver(remeasure).observe(track);
            else window.addEventListener("resize", remeasure, { passive: true });
            // Cards mostly inside the track are "on"; the edge ones shrink (CSS).
            if ("IntersectionObserver" in window) {
                const inView = new IntersectionObserver(
                    (entries) =>
                        entries.forEach((entry) =>
                            entry.target.classList.toggle("is-on", entry.intersectionRatio > 0.6),
                        ),
                    { root: track, threshold: [0, 0.6, 1] },
                );
                cards.forEach((card) => inView.observe(card));
            }
            remeasure();
        };

        if ("IntersectionObserver" in window) {
            const near = new IntersectionObserver(
                (entries) => {
                    if (entries.some((entry) => entry.isIntersecting)) {
                        near.disconnect();
                        measure();
                    }
                },
                { rootMargin: "600px 0px" },
            );
            near.observe(root);

            // Staggered entrance, once, when the slider first comes into view.
            cards.forEach((card, index) => card.style.setProperty("--fc-delay", `${Math.min(index, 5) * 0.08}s`));
            const entrance = new IntersectionObserver(
                (entries) => {
                    if (entries.some((entry) => entry.isIntersecting)) {
                        root.classList.add("is-in");
                        entrance.disconnect();
                    }
                },
                { threshold: 0.2 },
            );
            entrance.observe(root);
        } else {
            root.classList.add("is-in");
            cards.forEach((card) => card.classList.add("is-on"));
        }

        prev.hidden = false;
        next.hidden = false;
        prev.disabled = true; // the slider starts at its first card
        root.classList.add("is-ready");
        if (!("IntersectionObserver" in window)) measure();
    }
})();
