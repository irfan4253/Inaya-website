/* ============================================================
   site.js — shared behaviours (header disclosure nav, drawer, reveal)
   S4/P2 rework: the four-group disclosure navigation, the direct
   Library link and the 2-level drawer replace the old hover-only
   dropdown and the simple mobile accordion. State is ARIA-first:
   `aria-expanded` on triggers, `hidden` restored after close transitions,
   `.is-open` / `.open` for CSS.
   ============================================================ */
(function () {
    "use strict";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fineHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    /* ---------- Header scroll state ---------- */
    const header = document.getElementById("header");
    if (header) {
        const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 40);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
    }

    /* ---------- Disclosure navigation ---------- */
    const navPrimary = document.querySelector(".nav-primary");
    const navItems = navPrimary ? Array.from(navPrimary.querySelectorAll(".nav-item")) : [];

    const isItemOpen = (item) => item.classList.contains("is-open");

    /* how (and when) the open panel was opened. A click right after a
       hover-open, or while the pointer is still inside the item, keeps the
       panel open and makes it click-owned so the *next* click closes it. */
    const openedBy = new WeakMap();
    const hoverOpenedAt = new WeakMap();

    const runAfterTransition = (element, callback) => {
        if (reduceMotion) {
            callback();
            return;
        }
        element.addEventListener("transitionend", function onEnd(event) {
            if (event.target !== element) return;
            element.removeEventListener("transitionend", onEnd);
            callback();
        });
        window.setTimeout(callback, 700); // safety net for interrupted transitions
    };

    /* a flyout inside a dropdown (the units menu's «باقي الوحدات»).
       Click / Enter / Space toggle it, hover intent opens it on fine pointers,
       leaving it (pointer or focus) closes it, and Escape closes it before its
       dropdown. On open it measures itself and flips to the other side when
       the inline-end side would leave the viewport. */
    const flyouts = Array.from(document.querySelectorAll(".dd-sub"));
    const isFlyoutOpen = (sub) => sub.classList.contains("is-open");
    function closeFlyout(sub, returnFocus) {
        const button = sub.querySelector(".dd-sub-btn");
        const panel = sub.querySelector(".dd-flyout");
        sub.classList.remove("is-open");
        if (button) button.setAttribute("aria-expanded", "false");
        if (panel) panel.hidden = true;
        if (returnFocus && button) button.focus();
    }
    function openFlyout(sub) {
        const button = sub.querySelector(".dd-sub-btn");
        const panel = sub.querySelector(".dd-flyout");
        if (!panel) return;
        panel.removeAttribute("data-side");
        panel.hidden = false;
        sub.classList.add("is-open");
        if (button) button.setAttribute("aria-expanded", "true");
        const box = panel.getBoundingClientRect();
        panel.setAttribute("data-side", box.left < 0 || box.right > window.innerWidth ? "end" : "start");
    }

    const closeItem = (item) => {
        item.querySelectorAll(".dd-sub.is-open").forEach((sub) => closeFlyout(sub, false));
        const trigger = item.querySelector(".nav-link");
        const panel = item.querySelector(".dropdown");
        item.classList.remove("is-open");
        openedBy.delete(item);
        if (trigger) trigger.setAttribute("aria-expanded", "false");
        if (panel) runAfterTransition(panel, () => !isItemOpen(item) && (panel.hidden = true));
    };

    const openItem = (item, by = "click") => {
        for (const other of navItems) if (other !== item && isItemOpen(other)) closeItem(other);
        const trigger = item.querySelector(".nav-link");
        const panel = item.querySelector(".dropdown");
        if (!panel) return;
        panel.hidden = false;
        void panel.offsetWidth; // flush the closed state so the transition runs
        item.classList.add("is-open");
        if (trigger) trigger.setAttribute("aria-expanded", "true");
        openedBy.set(item, by);
        if (by === "hover") hoverOpenedAt.set(item, Date.now());
    };

    const closeAllItems = () => {
        for (const item of navItems) if (isItemOpen(item)) closeItem(item);
    };

    const openTimers = new WeakMap();
    const closeTimers = new WeakMap();

    navItems.forEach((item) => {
        const trigger = item.querySelector(".nav-link");
        const panel = item.querySelector(".dropdown");
        if (!trigger || !panel) return;

        trigger.addEventListener("click", () => {
            if (!isItemOpen(item)) {
                openItem(item, "click");
                return;
            }
            const byHover = openedBy.get(item) === "hover";
            const recentHover = Date.now() - (hoverOpenedAt.get(item) || 0) < 600;
            if (byHover && (recentHover || item.matches(":hover"))) {
                openedBy.set(item, "click"); // keep it open; the next click closes
                return;
            }
            closeItem(item);
        });

        // Tabbing past the last link closes the panel.
        item.addEventListener("focusout", (event) => {
            if (!item.contains(event.relatedTarget)) closeItem(item);
        });

        // Hover intent: fine pointers only, 120 ms open / 300 ms close.
        if (fineHover) {
            item.addEventListener("mouseenter", () => {
                window.clearTimeout(closeTimers.get(item));
                openTimers.set(
                    item,
                    window.setTimeout(() => openItem(item, "hover"), 120),
                );
            });
            item.addEventListener("mouseleave", () => {
                window.clearTimeout(openTimers.get(item));
                closeTimers.set(
                    item,
                    window.setTimeout(() => closeItem(item), 300),
                );
            });
        }
    });

    flyouts.forEach((sub) => {
        const button = sub.querySelector(".dd-sub-btn");
        if (!button) return;
        let openTimer = 0;
        let closeTimer = 0;
        button.addEventListener("click", () => (isFlyoutOpen(sub) ? closeFlyout(sub, false) : openFlyout(sub)));
        sub.addEventListener("focusout", (event) => {
            if (!sub.contains(event.relatedTarget)) closeFlyout(sub, false);
        });
        if (fineHover) {
            sub.addEventListener("mouseenter", () => {
                window.clearTimeout(closeTimer);
                openTimer = window.setTimeout(() => openFlyout(sub), 120);
            });
            sub.addEventListener("mouseleave", () => {
                window.clearTimeout(openTimer);
                closeTimer = window.setTimeout(() => closeFlyout(sub, false), 300);
            });
        }
    });

    if (navItems.length) {
        document.addEventListener("pointerdown", (event) => {
            if (navPrimary && !navPrimary.contains(event.target)) closeAllItems();
        });
    }

    /* a `.dd-link` / `.mega-link` that points at the current page with a
       `#fragment` closes the open panel — the About merge links
       `/about/#vision-message` from its own page (R6). The click still
       navigates; only the panel state changes. */
    if (navPrimary) {
        navPrimary.addEventListener("click", (event) => {
            const link = event.target.closest(".dd-link, .mega-link");
            if (!link) return;
            const href = link.getAttribute("href") || "";
            const hashIndex = href.indexOf("#");
            if (hashIndex < 0) return;
            const path = href.slice(0, hashIndex);
            const normalise = (value) => (value.endsWith("/") ? value : `${value}/`);
            if (path === "" || normalise(path) === normalise(window.location.pathname)) closeAllItems();
        });
    }

    /* ---------- Mobile drawer ---------- */
    const mobileNav = document.getElementById("mobileNav");
    const menuToggle = document.getElementById("menuToggle");
    const menuClose = document.getElementById("menuClose");
    const isDrawerOpen = () => Boolean(mobileNav && mobileNav.classList.contains("open"));

    function openDrawer() {
        if (!mobileNav || !menuClose) return;
        mobileNav.hidden = false;
        mobileNav.removeAttribute("inert");
        document.body.classList.add("nav-open");
        if (menuToggle) menuToggle.setAttribute("aria-expanded", "true");
        window.requestAnimationFrame(() => {
            mobileNav.classList.add("open");
            menuClose.focus();
        });
    }

    function closeDrawer(returnFocus) {
        if (!mobileNav) return;
        mobileNav.classList.remove("open");
        mobileNav.setAttribute("inert", "");
        document.body.classList.remove("nav-open");
        if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
        if (returnFocus && menuToggle) menuToggle.focus();
        runAfterTransition(mobileNav, () => !isDrawerOpen() && (mobileNav.hidden = true));
    }

    if (mobileNav && menuToggle && menuClose) {
        menuToggle.addEventListener("click", () => (isDrawerOpen() ? closeDrawer(true) : openDrawer()));
        menuClose.addEventListener("click", () => closeDrawer(true));

        // Link selection closes the drawer and navigates.
        mobileNav.addEventListener("click", (event) => {
            if (event.target.closest("a[href]")) closeDrawer(false);
        });

        // Tab trap.
        mobileNav.addEventListener("keydown", (event) => {
            if (event.key !== "Tab") return;
            const focusables = Array.from(mobileNav.querySelectorAll("a[href], button:not([disabled])")).filter(
                (element) => element.getClientRects().length > 0,
            );
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        });

        // Level 1 accordions (max-height; hidden restored after close).
        mobileNav.querySelectorAll(".m-group").forEach((group) => {
            const head = group.querySelector(".m-head");
            const sub = group.querySelector(".m-sub");
            if (!head || !sub) return;
            head.addEventListener("click", () => {
                const expanded = head.getAttribute("aria-expanded") === "true";
                if (expanded) {
                    head.setAttribute("aria-expanded", "false");
                    sub.style.maxHeight = "0px";
                    runAfterTransition(sub, () => {
                        if (head.getAttribute("aria-expanded") === "false") sub.hidden = true;
                    });
                } else {
                    sub.hidden = false;
                    sub.style.maxHeight = "0px";
                    void sub.offsetWidth;
                    head.setAttribute("aria-expanded", "true");
                    sub.style.maxHeight = sub.scrollHeight + "px";
                }
            });
        });

        // Level 2 (C-02): each college row expands its own program list.
        const syncGroupHeight = (group) => {
            const sub = group ? group.querySelector(".m-sub") : null;
            if (sub && !sub.hidden) sub.style.maxHeight = sub.scrollHeight + "px";
        };

        mobileNav.querySelectorAll(".m-subhead").forEach((subhead) => {
            const target = document.getElementById(subhead.getAttribute("aria-controls"));
            if (!target) return;
            subhead.addEventListener("click", () => {
                const group = subhead.closest(".m-group");
                const expanded = subhead.getAttribute("aria-expanded") === "true";
                if (expanded) {
                    subhead.setAttribute("aria-expanded", "false");
                    target.style.maxHeight = "0px";
                    runAfterTransition(target, () => {
                        if (subhead.getAttribute("aria-expanded") === "false") target.hidden = true;
                        syncGroupHeight(group);
                    });
                } else {
                    target.hidden = false;
                    target.style.maxHeight = "0px";
                    void target.offsetWidth;
                    subhead.setAttribute("aria-expanded", "true");
                    target.style.maxHeight = target.scrollHeight + "px";
                    runAfterTransition(target, () => syncGroupHeight(group));
                }
            });
        });
    }

    /* ---------- Escape (one key, one target) ---------- */
    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        if (isDrawerOpen()) {
            event.preventDefault();
            closeDrawer(true);
            return;
        }
        const openSub = flyouts.find(isFlyoutOpen);
        if (openSub) {
            event.preventDefault();
            closeFlyout(openSub, true);
            return;
        }
        const open = navItems.find(isItemOpen);
        if (open) {
            event.preventDefault();
            const trigger = open.querySelector(".nav-link");
            closeItem(open);
            if (trigger) trigger.focus();
        }
    });

    /* ---------- Scroll reveal (IntersectionObserver) ----------
       Skipped under reduced motion: the CSS media query shows everything. */
    if (!reduceMotion) {
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("in");
                        io.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.16,
                rootMargin: "0px 0px -8% 0px",
            },
        );
        document.querySelectorAll(".reveal, [data-stagger]").forEach((el) => io.observe(el));

        /* stagger children timing via CSS custom property */
        document.querySelectorAll("[data-stagger]").forEach((group) => {
            Array.from(group.children).forEach((child, index) => {
                child.style.setProperty("--s-delay", index * 0.09 + "s");
            });
        });
    }

    /* ---------- C-06 TOC scroll-spy ----------
       Sets aria-current="location" on the TOC link of the section in view.
       Pure functionality, so it runs under reduced motion too. */
    const toc = document.querySelector(".toc");
    if (toc) {
        const links = new Map();
        toc.querySelectorAll('a[href^="#"]').forEach((link) => links.set(link.getAttribute("href").slice(1), link));
        const headings = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
        if (headings.length > 0) {
            let frame = null;
            const sync = () => {
                frame = null;
                const header = document.querySelector(".site-header");
                const offset = (header ? header.offsetHeight : 86) + 90;
                let current = null;
                for (const heading of headings) {
                    if (heading.getBoundingClientRect().top <= offset) current = heading;
                    else break;
                }
                for (const [id, link] of links) {
                    if (current && id === current.id) link.setAttribute("aria-current", "location");
                    else link.removeAttribute("aria-current");
                }
            };
            const schedule = () => {
                if (frame === null) frame = window.requestAnimationFrame(sync);
            };
            window.addEventListener("scroll", schedule, { passive: true });
            window.addEventListener("resize", schedule);
            sync();
        }
    }

    /* ---------- C-11 bank cards: copy the IBAN (normalised, spaces removed) ----------
       Appendix F feedback — the visible label becomes «تم النسخ» for 2 s
       and the aria-live status is cleared before it is (re)set so a repeat
       copy is announced again; a failed copy shows «تعذّر النسخ». */
    document.querySelectorAll("[data-copy]").forEach((button) => {
        const label = button.querySelector("[data-copy-label]");
        const defaultLabel = label ? label.textContent : "";
        let labelTimer = 0;
        button.addEventListener("click", async () => {
            const status = button.closest(".bank")?.querySelector("[data-copy-status]");
            const value = (button.getAttribute("data-copy") || "").replace(/\s+/g, "");
            let message;
            try {
                await navigator.clipboard.writeText(value);
                message = "تم النسخ";
            } catch {
                message = "تعذّر النسخ";
            }
            if (status) {
                status.textContent = "";
                window.setTimeout(() => {
                    status.textContent = message;
                }, 60);
            }
            if (label) {
                label.textContent = message;
                window.clearTimeout(labelTimer);
                labelTimer = window.setTimeout(() => {
                    label.textContent = defaultLabel;
                }, 2000);
            }
        });
    });

    /* ---------- C-12 certificate / lab-photo lightbox (native <dialog>) ----------
       The grid links work without JS; here they are upgraded to a modal with
       previous/next and a close button. Escape closes natively and focus
       returns to the opener. lab photos join the same dialog; they have
       no <figcaption>, so their caption is the lab card's heading.
       the photo-grid gallery joins too; its caption is the photo's alt text. */
    const shots = Array.from(document.querySelectorAll("a.cert, a.lab-shot, a.photo-shot"));
    if (shots.length > 0 && typeof HTMLDialogElement !== "undefined") {
        const items = shots.map((link) => {
            const figure = link.closest("figure");
            const img = link.querySelector("img");
            return {
                src: link.getAttribute("href") || "",
                avif: link.dataset.avif || "",
                alt: (img && img.getAttribute("alt")) || "",
                caption:
                    figure?.querySelector("figcaption")?.textContent?.trim() ||
                    link.closest(".lab-card")?.querySelector("h3")?.textContent?.trim() ||
                    (link.classList.contains("photo-shot") && img ? img.getAttribute("alt") : "") ||
                    "",
            };
        });

        /* Trusted Types forbids string-to-HTML sinks, so the dialog is
           built node by node. The figure holds <picture>: show() points the AVIF
           source at the item's data-avif (when the link carries one) and keeps
           the img's href as the universal fallback. */
        const dialog = document.createElement("dialog");
        dialog.className = "lightbox";
        const closeId = "lightbox-caption";
        dialog.setAttribute("aria-labelledby", closeId);
        const icon = (viewBox, href) => {
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("viewBox", viewBox);
            svg.setAttribute("fill", "none");
            svg.setAttribute("aria-hidden", "true");
            const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
            use.setAttribute("href", href);
            svg.append(use);
            return svg;
        };
        const button = (action, label, viewBox, href) => {
            const node = document.createElement("button");
            node.type = "button";
            node.className = "lb-btn";
            node.setAttribute(`data-lb-${action}`, "");
            node.setAttribute("aria-label", label);
            node.append(icon(viewBox, href));
            return node;
        };
        const bar = document.createElement("div");
        bar.className = "lb-bar";
        bar.append(
            button("prev", "السابق", "0 0 12 12", "#i-go"),
            button("next", "التالي", "0 0 12 12", "#i-go"),
            Object.assign(document.createElement("span"), { className: "lb-spacer" }),
            button("close", "إغلاق", "0 0 24 24", "#i-close"),
        );
        const figure = document.createElement("figure");
        figure.className = "lb-fig";
        const picture = document.createElement("picture");
        const source = document.createElement("source");
        source.type = "image/avif";
        const img = document.createElement("img");
        img.alt = "";
        img.decoding = "async";
        picture.append(source, img);
        const caption = document.createElement("figcaption");
        caption.className = "lb-cap";
        caption.id = closeId;
        figure.append(picture, caption);
        dialog.append(bar, figure);
        document.body.append(dialog);

        let index = 0;
        let opener = null;

        const show = (next) => {
            index = (next + items.length) % items.length;
            if (items[index].avif) source.srcset = items[index].avif;
            else source.removeAttribute("srcset");
            img.src = items[index].src;
            img.alt = items[index].alt;
            caption.textContent = items[index].caption;
        };

        shots.forEach((link, shotIndex) => {
            link.addEventListener("click", (event) => {
                event.preventDefault();
                opener = link;
                show(shotIndex);
                dialog.showModal();
            });
        });

        dialog.querySelector("[data-lb-prev]").addEventListener("click", () => show(index - 1));
        dialog.querySelector("[data-lb-next]").addEventListener("click", () => show(index + 1));
        const closeLightbox = () => dialog.close();
        dialog.querySelector("[data-lb-close]").addEventListener("click", closeLightbox);
        dialog.addEventListener("close", () => {
            if (opener) opener.focus();
        });
    }

    /* ---------- Print: reveal closed accordions ----------
       The print stylesheet reveals closed <details> content through
       `::details-content`; this handler covers browsers without it (and is a
       belt-and-braces path in Chromium). It restores the exact open/closed
       state after printing. */
    let openedForPrint = [];
    window.addEventListener("beforeprint", () => {
        openedForPrint = [];
        document.querySelectorAll("details:not([open])").forEach((details) => {
            details.setAttribute("open", "");
            openedForPrint.push(details);
        });
    });
    window.addEventListener("afterprint", () => {
        openedForPrint.forEach((details) => details.removeAttribute("open"));
        openedForPrint = [];
    });
})();
