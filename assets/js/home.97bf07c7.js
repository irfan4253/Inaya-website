/* ============================================================
   home.js — home-only GSAP orchestration
   Extracted from index.html @ 242f96e.
   Self-hosted GSAP 3.12.5 + ScrollTrigger load before this file (defer keeps
   order). Under prefers-reduced-motion this file does nothing beyond making
   the hero items visible (A-16).

   A-18: ScrollTrigger.refresh() is called on window load so trigger offsets
   are correct once lazy images and `content-visibility` sections have settled.
   ============================================================ */
(function () {
    "use strict";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gsap = window.gsap;

    if (reduceMotion || !gsap) {
        document.querySelectorAll("[data-hero]").forEach((el) => {
            el.style.opacity = 1;
            el.style.transform = "none";
        });
        return;
    }

    /* ---------- Hero load sequence + parallax (GSAP) ---------- */
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".site-header", { y: -30, opacity: 0, duration: 0.8 }).to(
        "[data-hero]",
        { opacity: 1, y: 0, duration: 1, stagger: 0.13 },
        "-=.3",
    );

    /* when the logo preloader plays, the hero sequence waits for
       it (`inaya:preloader-done`, preloader.js) so it runs as the page is
       revealed; the 6.5 s fallback matches the preloader's own failsafe. */
    const root = document.documentElement;
    if (root.hasAttribute("data-preloader") && root.getAttribute("data-preloader-state") !== "done") {
        tl.pause();
        const play = () => tl.play();
        document.addEventListener("inaya:preloader-done", play, { once: true });
        setTimeout(play, 6500);
    }

    /* hero background clip. Skipped for reduced motion, Save-Data,
       2g/slow-2g, automation (keeps the Playwright baselines) and print; the photo stays. */
    const heroVideo = document.querySelector(".hero-video");
    const conn = navigator.connection;
    if (
        heroVideo &&
        !navigator.webdriver &&
        !(conn && (conn.saveData || /2g/.test(conn.effectiveType))) &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
        heroVideo.addEventListener("playing", () => heroVideo.classList.add("is-playing"), { once: true });
        heroVideo.play().catch(() => {});
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) heroVideo.pause();
            else heroVideo.play().catch(() => {});
        });
    }

    if (window.ScrollTrigger) {
        const ScrollTrigger = window.ScrollTrigger;
        gsap.registerPlugin(ScrollTrigger);

        /* hero image parallax */
        gsap.to("#heroImg", {
            yPercent: 12,
            ease: "none",
            scrollTrigger: {
                trigger: ".hero",
                start: "top top",
                end: "bottom top",
                scrub: true,
            },
        });

        /* subtle image parallax inside the about frame */
        gsap.utils.toArray(".about-visual .frame img").forEach((img) => {
            gsap.fromTo(
                img,
                { yPercent: -6 },
                {
                    yPercent: 6,
                    ease: "none",
                    scrollTrigger: {
                        trigger: img,
                        start: "top bottom",
                        end: "bottom top",
                        scrub: true,
                    },
                },
            );
        });

        /* practical — the crest's shield opens onto the photograph */
        const shieldClip = document.getElementById("shieldPath");
        const shieldLine = document.getElementById("shieldLine");
        if (shieldClip && shieldLine) {
            const shield = { s: 0.9 };
            const applyShield = () => {
                const t = "translate(.5 .5) scale(" + shield.s.toFixed(4) + ") translate(-.5 -.5)";
                shieldClip.setAttribute("transform", t);
                shieldLine.setAttribute("transform", t);
                shieldLine.style.opacity = Math.max(0, 1 - (shield.s - 1) / 0.14).toFixed(3);
            };
            applyShield();
            gsap.to(shield, {
                s: 1.8,
                ease: "none",
                onUpdate: applyShield,
                scrollTrigger: {
                    trigger: "#shield",
                    start: "top 62%",
                    end: "bottom 30%",
                    scrub: 0.6,
                },
            });
            gsap.fromTo(
                "#shield img",
                { scale: 1.18 },
                {
                    scale: 1,
                    ease: "none",
                    scrollTrigger: {
                        trigger: "#shield",
                        start: "top bottom",
                        end: "bottom top",
                        scrub: true,
                    },
                },
            );
        }

        /* the page edge flattens as the section arrives */
        document.querySelectorAll(".practical .edge, .announce .edge, .vm .edge").forEach((edge) => {
            gsap.fromTo(
                edge,
                { scaleY: 1 },
                {
                    scaleY: 0.2,
                    ease: "none",
                    scrollTrigger: {
                        trigger: edge.parentNode,
                        start: "top bottom",
                        end: "top 35%",
                        scrub: true,
                    },
                },
            );
        });

        /* A-18: once lazy content has loaded, recalculate trigger positions. */
        window.addEventListener("load", () => ScrollTrigger.refresh());
    }
})();
