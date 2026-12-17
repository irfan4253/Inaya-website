/* ============================================================
   preloader.js — the logo preloader's gate

   A classic, blocking script at the top of <head>, before the stylesheet
   (head.html), so it decides before the first paint — the cover never
   flashes on a page that does not play the preloader.

   It plays once per tab session (sessionStorage), on whichever page the
   visitor lands. Never under prefers-reduced-motion, in a hidden tab, in an
   automated browser (navigator.webdriver — the Playwright specs and the
   parity capture) or without sessionStorage.
   Review switch: ?preloader=a | ?preloader=b forces a variation over every
   rule above; ?preloader=off disables it for that load.

   When it plays, the gate sets html[data-preloader="a|b"] (preloader.css
   paints the cover from the first frame), preloads the outlined logo and
   loads the controller (preloader-run.js, from this tag's data-run).
   ============================================================ */
(function () {
    "use strict";

    /* The client chooses the variation (D-62): "a" = «حبر وضوء» (light —
       the crest is inked, the name is written), "b" = «بوابة الدرع» (navy —
       the crest fills as the page loads, then opens onto the site). */
    const DEFAULT_VARIANT = "b";
    const LOGO_URL = "/assets/images/brand/logo-full.svg";
    const SESSION_KEY = "inaya:preloader";

    const run = document.currentScript && document.currentScript.getAttribute("data-run");
    if (!run) return;
    const param = new URLSearchParams(location.search).get("preloader");
    if (param === "off") return;
    const forced = param === "a" || param === "b" ? param : null;
    if (!forced) {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        if (document.visibilityState === "hidden" || navigator.webdriver) return;
        try {
            if (sessionStorage.getItem(SESSION_KEY)) return;
            sessionStorage.setItem(SESSION_KEY, "1");
        } catch {
            return;
        }
    }

    document.documentElement.setAttribute("data-preloader", forced || DEFAULT_VARIANT);
    document.documentElement.setAttribute("data-preloader-logo", LOGO_URL);
    const preload = document.createElement("link");
    preload.rel = "preload";
    preload.as = "fetch";
    preload.crossOrigin = "anonymous";
    preload.href = LOGO_URL;
    document.head.append(preload);
    /* `script.src = …` is a TrustedScriptURL sink; a dynamic import
       is not, so the controller loads as a same-origin module under the CSP. */
    import(run).catch(() => {});
})();
