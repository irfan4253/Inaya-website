/**
 * src/scripts/contact-form.js — the contact page enquiry form.
 *
 * Front end only. The page's CSP forbids form submission (form-action
 * 'none'), so the submit is always prevented: the form validates, shows a
 * busy state (aria-busy, disabled fieldset) for 900 ms, then the success
 * panel — or the failure panel when the page is opened with ?enquiry=fail,
 * which is how the failure state is reviewed until the client names a
 * destination. The form ships `hidden` and appears only here, so without JS
 * the reader sees the noscript note with the phone and email instead.
 * Copy lives in the markup (data-* attributes and the static panels); this
 * file builds no HTML.
 */
(() => {
    const form = document.getElementById("enquiry-form");
    if (!form) return;
    const fieldset = form.querySelector(".form-fields");
    const submit = form.querySelector(".form-submit");
    const summary = form.querySelector(".form-summary");
    const ok = form.querySelector(".form-ok");
    const failPanel = form.querySelector(".form-fail");
    const retry = form.querySelector("[data-retry]");
    const msg = (key) => form.getAttribute(`data-${key}`) || "";
    const submitLabel = submit.textContent;

    const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const MOBILE = /^(05\d{8}|\+9665\d{8})$/;

    const setError = (control, text) => {
        const error = document.getElementById(`${control.id}-err`);
        if (text) {
            control.setAttribute("aria-invalid", "true");
            if (error) {
                error.textContent = text;
                error.hidden = false;
            }
        } else {
            control.removeAttribute("aria-invalid");
            if (error) {
                error.textContent = "";
                error.hidden = true;
            }
        }
        return !text;
    };

    const check = (control) => {
        const value = control.type === "checkbox" ? control.checked : control.value.trim();
        if (control.type === "checkbox") return setError(control, value ? "" : msg("err-consent"));
        if (!value) return setError(control, control.tagName === "SELECT" ? msg("err-type") : msg("err-required"));
        if (control.type === "email" && !EMAIL.test(value)) return setError(control, msg("err-email"));
        if (control.type === "tel" && !MOBILE.test(value.replace(/[\s-]/g, "")))
            return setError(control, msg("err-mobile"));
        return setError(control, "");
    };

    const controls = [...form.querySelectorAll("input, select, textarea")];
    for (const control of controls) {
        control.addEventListener(
            control.type === "checkbox" || control.tagName === "SELECT" ? "change" : "blur",
            () => {
                if (control.hasAttribute("aria-invalid")) check(control);
            },
        );
    }

    const setBusy = (busy) => {
        form.setAttribute("aria-busy", String(busy));
        fieldset.disabled = busy;
        submit.textContent = busy ? msg("busy") : submitLabel;
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        ok.hidden = true;
        failPanel.hidden = true;
        const invalid = controls.filter((control) => !check(control));
        if (invalid.length > 0) {
            summary.hidden = false;
            invalid[0].focus();
            return;
        }
        summary.hidden = true;
        setBusy(true);
        const fails = new URLSearchParams(window.location.search).get("enquiry") === "fail";
        window.setTimeout(() => {
            setBusy(false);
            if (fails) {
                failPanel.hidden = false;
                failPanel.focus();
            } else {
                form.reset();
                fieldset.hidden = true;
                ok.hidden = false;
                ok.focus();
            }
        }, 900);
    });

    retry.addEventListener("click", () => {
        failPanel.hidden = true;
        controls[0].focus();
    });

    form.hidden = false;
})();
