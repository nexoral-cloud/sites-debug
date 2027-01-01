"use strict";

(async () => {
    const user = await Nexoral.requireUser();

    if (!user) return;

    document.getElementById("privateContent")
        .classList.remove("hidden");

    document.getElementById("email").textContent = user.email;
    document.getElementById("name").value = user.name || "";

    document.getElementById("nameForm")
    .addEventListener("submit", async event => {
        event.preventDefault();

        const button = event.target.querySelector("button");
        button.disabled = true;

        try {
            const name = document.getElementById("name").value.trim();

            if (!name) {
                throw new Error("Bitte Namen eingeben.");
            }

            await Nexoral.init().account.updateName({ name });

            Nexoral.status("Name erfolgreich gespeichert!");
        } catch (error) {
            Nexoral.status(Nexoral.message(error), true);
        } finally {
            button.disabled = false;
        }
    });
})();
