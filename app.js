"use strict";

(async () => {
    const user = await Nexoral.requireUser();

    if (!user) return;

    document.getElementById("privateContent")
        .classList.remove("hidden");

    document.getElementById("username").textContent =
        user.name || user.email;

    Nexoral.bindLogout();

    const { storage } = Nexoral.init();
    const bucketId = CONFIG.bucketId;

    const list = document.getElementById("fileList");
    const uploadStatus = document.getElementById("uploadStatus");

    if (!user.emailVerification) {
        document.getElementById("verifyWarning")
            .classList.remove("hidden");
    }

    document.getElementById("verifyButton")
    .addEventListener("click", async () => {
        try {
            await Nexoral.sendVerification();
            Nexoral.status("Bestätigungs-E-Mail versendet.");
        } catch (error) {
            Nexoral.status(Nexoral.message(error), true);
        }
    });

    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes < 0) return "?";

        if (bytes < 1024) return bytes + " B";

        return (bytes / 1024 / 1024).toFixed(2) + " MB";
    }

    async function refreshFiles() {
        list.replaceChildren();

        if (!bucketId) {
            Nexoral.status("Bucket-ID fehlt.", true);
            return;
        }

        try {
            const result = await storage.listFiles({
                bucketId,
                queries: [
                    Appwrite.Query.limit(100)
                ]
            });

            if (result.files.length === 0) {
                const item = document.createElement("li");
                item.textContent = "Noch keine Dateien vorhanden.";
                list.appendChild(item);
                return;
            }

            for (const file of result.files) {
                const item = document.createElement("li");

                const name = document.createElement("strong");
                name.textContent = file.name;

                const details = document.createElement("p");
                details.textContent =
                    formatBytes(file.sizeOriginal);

                item.append(name, details);
                list.appendChild(item);
            }

            if (result.total > result.files.length) {
                Nexoral.status(
                    "Es werden die ersten 100 Dateien angezeigt."
                );
            }
        } catch (error) {
            Nexoral.status(Nexoral.message(error), true);
        }
    }

    document.getElementById("refreshButton")
    .addEventListener("click", refreshFiles);

    document.getElementById("uploadButton")
    .addEventListener("click", async () => {
        const input = document.getElementById("fileInput");
        const files = Array.from(input.files);

        if (!files.length) {
            uploadStatus.textContent = "Bitte Datei auswählen.";
            return;
        }

        const button = document.getElementById("uploadButton");
        button.disabled = true;

        let completed = 0;

        try {
            for (const file of files) {
                uploadStatus.textContent =
                    `Lade ${file.name} hoch ...`;

                await storage.createFile({
                    bucketId,
                    fileId: Appwrite.ID.unique(),
                    file,
                    permissions: [
                        Appwrite.Permission.read(
                            Appwrite.Role.user(user.$id)
                        ),
                        Appwrite.Permission.delete(
                            Appwrite.Role.user(user.$id)
                        )
                    ]
                });

                completed++;
            }

            uploadStatus.textContent =
                `${completed} Datei(en) hochgeladen!`;

            input.value = "";

            await refreshFiles();
        } catch (error) {
            uploadStatus.textContent =
                `${completed} Datei(en) erfolgreich. Fehler: ` +
                Nexoral.message(error);
        } finally {
            button.disabled = false;
        }
    });

    await refreshFiles();
})();
