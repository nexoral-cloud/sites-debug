"use strict";

const NexoralStyle = (() => {
    const KEY = "nexoral-theme";

    function getTheme() {
        try {
            return localStorage.getItem(KEY) || "system";
        } catch {
            return "system";
        }
    }

    function applyTheme() {
        const choice = getTheme();

        const systemDark = window.matchMedia(
            "(prefers-color-scheme: dark)"
        ).matches;

        const dark = choice === "dark" ||
            (choice === "system" && systemDark);

        document.documentElement.dataset.theme =
            dark ? "dark" : "light";

        document.querySelectorAll("[data-theme-button]")
            .forEach(button => {
                button.textContent = dark ? "☀" : "☾";
                button.title = dark
                    ? "Hellmodus einschalten"
                    : "Dunkelmodus einschalten";
            });
    }

    function setTheme(theme) {
        if (!["light", "dark", "system"].includes(theme)) {
            return;
        }

        try {
            localStorage.setItem(KEY, theme);
        } catch {}

        applyTheme();
    }

    function toggleTheme() {
        const dark =
            document.documentElement.dataset.theme === "dark";

        setTheme(dark ? "light" : "dark");
    }

    function initialize() {
        applyTheme();

        document.querySelectorAll("[data-theme-button]")
            .forEach(button => {
                button.addEventListener("click", toggleTheme);
            });

        const page = location.pathname.split("/").pop() ||
            "index.html";

        document.querySelectorAll("[data-nav]")
            .forEach(link => {
                if (link.getAttribute("href") === page) {
                    link.classList.add("active");
                    link.setAttribute("aria-current", "page");
                }
            });
    }

    window.matchMedia("(prefers-color-scheme: dark)")
        .addEventListener("change", applyTheme);

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );
    } else {
        initialize();
    }

    return {
        setTheme,
        getTheme,
        toggleTheme,
        applyTheme
    };
})();
