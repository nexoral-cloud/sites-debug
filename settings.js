"use strict";

(async () => {
    const user = await Nexoral.requireUser();

    if (!user) return;

    document.getElementById("privateContent")
        .classList.remove("hidden");

    document.getElementById("email").textContent = user.email;
    document.getElementById("name").value = user.name || "";

    const themeSelect = document.getElementById("themeSelect");

    themeSelect.value = NexoralStyle.getTheme();

    themeSelect.addEventListener("change", () => {
        NexoralStyle.setTheme(themeSelect.value);
    });

    Nexoral.bindLogout();

    document.getElementById("nameForm")
        .addEventListener("submit", async event => {
            event.preventDefault();

            const button = event.submitter;
            button.disabled = true;

            try {
                const name = document.getElementById("name")
                    .value.trim();

                if (!name) {
                    throw new Error("Bitte Namen eingeben.");
                }

                await Nexoral.init().account.updateName({
                    name
                });

                Nexoral.status("Name gespeichert!");
            } catch (error) {
                Nexoral.status(Nexoral.message(error), true);
            } finally {
                button.disabled = false;
            }
        });

    document.getElementById("passwordForm")
        .addEventListener("submit", async event => {
            event.preventDefault();

            const button = event.submitter;
            button.disabled = true;

            try {
                const oldPassword =
                    document.getElementById("oldPassword").value;

                const password =
                    document.getElementById("newPassword").value;

                const confirm =
                    document.getElementById("confirmPassword").value;

                if (password !== confirm) {
                    throw new Error(
                        "Die neuen Passwörter stimmen nicht überein."
                    );
                }

                await Nexoral.changePassword(
                    oldPassword,
                    password
                );

                event.target.reset();

                Nexoral.status("Passwort erfolgreich geändert!");
            } catch (error) {
                Nexoral.status(Nexoral.message(error), true);
            } finally {
                button.disabled = false;
            }
        });
})();
