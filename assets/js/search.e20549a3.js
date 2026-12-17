/**
 * src/scripts/search.js — (G2, D-125): the site search. D-139: the
 * box sits in the footer of every page (it was on the home hero).
 *
 * The box ships `hidden` and only appears when this script runs, so a reader
 * without JS never meets a control that does nothing. The index (one JSON
 * file per language, written by tools/build.mjs) is fetched on the first
 * focus of the input, never on page load. Matching is done on normalised
 * text: Arabic diacritics and tatweel are dropped, the hamza forms of alif,
 * alif maqsura, ta marbuta, hamza on waw/ya and Arabic-Indic digits are
 * folded, and Latin text is lower-cased — so «الاشعه», «الأشعة» and
 * «الأَشِعَّة» find the same pages. Every query token of two or more
 * characters must appear in the page; the title weighs 3, a section heading
 * 2, the summary and body text 1. The result list is a listbox built with
 * DOM APIs only (no HTML strings), driven from the input with ArrowUp/Down,
 * Enter and Escape. All copy comes from data-* attributes on the root.
 */
(() => {
    const root = document.querySelector("[data-search]");
    if (!root) return;
    const input = root.querySelector('input[type="search"]');
    const list = root.querySelector('[role="listbox"]');
    const status = root.querySelector("[aria-live]");
    if (!input || !list || !status) return;

    const copy = {
        count: root.getAttribute("data-count") || "{n}",
        none: root.getAttribute("data-none") || "",
        hint: root.getAttribute("data-hint") || "",
    };
    const MAX = 8;
    let entries = null;
    let loading = null;
    let results = [];
    let active = -1;

    const DIGITS = /[٠-٩۰-۹]/g;
    const normalize = (value) =>
        String(value || "")
            .normalize("NFC")
            .replace(/[ً-ْٰـ]/g, "")
            .replace(/[أإآٱ]/g, "ا")
            .replace(/ى/g, "ي")
            .replace(/ة/g, "ه")
            .replace(/ؤ/g, "و")
            .replace(/ئ/g, "ي")
            .replace(DIGITS, (digit) => String((digit.charCodeAt(0) & 0xf) % 10))
            .toLowerCase();

    /* A light stem on query tokens only: an Arabic word of four letters or
       more loses a final ta marbuta (folded to ha above), so the noun finds
       its adjective — «الأشعة» matches «الإشعاعية». */
    const stem = (token) => (token.length >= 4 && /[ء-ي]ه$/.test(token) ? token.slice(0, -1) : token);

    const load = () => {
        if (!loading) {
            const url = root.getAttribute("data-index");
            loading = fetch(url, { credentials: "same-origin" })
                .then((response) => (response.ok ? response.json() : []))
                .then((data) => {
                    entries = (Array.isArray(data) ? data : []).map((entry) => ({
                        entry,
                        t: normalize(entry.t),
                        h: normalize((entry.h || []).join(" ")),
                        s: normalize(entry.s),
                        x: normalize(entry.x),
                    }));
                })
                .catch(() => {
                    entries = [];
                });
        }
        return loading;
    };

    const score = (item, tokens) => {
        let total = 0;
        for (const token of tokens) {
            const weight = item.t.includes(token)
                ? 3
                : item.h.includes(token)
                  ? 2
                  : item.s.includes(token) || item.x.includes(token)
                    ? 1
                    : 0;
            if (weight === 0) return 0;
            total += weight;
        }
        return total;
    };

    const setActive = (index) => {
        const options = list.querySelectorAll('[role="option"]');
        active = options.length === 0 ? -1 : (index + options.length) % options.length;
        options.forEach((option, position) => option.setAttribute("aria-selected", String(position === active)));
        if (active >= 0) {
            input.setAttribute("aria-activedescendant", options[active].id);
            options[active].scrollIntoView({ block: "nearest" });
        } else {
            input.removeAttribute("aria-activedescendant");
        }
    };

    const close = () => {
        list.replaceChildren();
        list.hidden = true;
        input.setAttribute("aria-expanded", "false");
        input.removeAttribute("aria-activedescendant");
        results = [];
        active = -1;
    };

    const render = (query) => {
        list.replaceChildren();
        results.forEach(({ entry }, position) => {
            const option = document.createElement("li");
            option.id = `site-search-opt-${position}`;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            const link = document.createElement("a");
            link.href = entry.u;
            link.tabIndex = -1;
            const title = document.createElement("span");
            title.className = "ss-title";
            title.textContent = entry.t;
            link.append(title);
            if (entry.s) {
                const summary = document.createElement("span");
                summary.className = "ss-sum";
                summary.textContent = entry.s.length > 110 ? `${entry.s.slice(0, 110).trim()}…` : entry.s;
                link.append(summary);
            }
            option.append(link);
            list.append(option);
        });
        if (results.length === 0) {
            const empty = document.createElement("li");
            empty.className = "ss-empty";
            empty.setAttribute("role", "presentation");
            empty.textContent = copy.none.replace("{q}", query);
            list.append(empty);
        }
        list.hidden = false;
        input.setAttribute("aria-expanded", "true");
        status.textContent = results.length
            ? copy.count.replace("{n}", String(results.length))
            : copy.none.replace("{q}", query);
        active = -1;
        input.removeAttribute("aria-activedescendant");
    };

    const run = () => {
        const query = input.value.trim();
        const tokens = normalize(query)
            .split(/\s+/)
            .filter((token) => token.length >= 2)
            .map(stem);
        if (tokens.length === 0) {
            close();
            status.textContent = query ? copy.hint : "";
            return;
        }
        if (!entries) {
            load().then(run);
            return;
        }
        results = entries
            .map((item, order) => ({ ...item, order, score: score(item, tokens) }))
            .filter((item) => item.score > 0)
            .sort((a, b) => b.score - a.score || a.order - b.order)
            .slice(0, MAX);
        render(query);
    };

    input.addEventListener("focus", load, { once: true });
    input.addEventListener("input", run);
    input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            if (results.length === 0) return;
            event.preventDefault();
            setActive(active + (event.key === "ArrowDown" ? 1 : -1));
        } else if (event.key === "Enter") {
            /* Follow the option's own link (no navigation sink in this file). */
            const link = list.querySelectorAll('[role="option"] a')[active >= 0 ? active : 0];
            if (!link) return;
            event.preventDefault();
            link.click();
        } else if (event.key === "Escape") {
            if (input.value === "" && list.hidden) return;
            event.preventDefault();
            input.value = "";
            close();
            status.textContent = "";
        }
    });
    document.addEventListener("click", (event) => {
        if (!root.contains(event.target)) close();
    });

    root.hidden = false;
})();
