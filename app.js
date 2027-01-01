"use strict";

(async () => {
    const user = await Nexoral.requireUser();

    if (!user) return;

    document.getElementById("privateContent")
        .classList.remove("hidden");

    const { storage } = Nexoral.init();
    const bucketId = CONFIG.bucketId;

    const input = document.getElementById("fileInput");
    const list = document.getElementById("fileList");
    const uploadStatus = document.getElementById("uploadStatus");

    document.getElementById("chooseFiles")
        .addEventListener("click", () => input.click());

    input.addEventListener("change", () => {
        const count = input.files.length;

        document.getElementById("selectedFiles").textContent =
            count === 0
                ? ""
                : `${count} Datei(en) ausgewählt`;
    });

    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes < 0) {
            return "?";
        }

        if (bytes < 1024) {
            return bytes + " B";
        }

        return (bytes / 1048576).toFixed(2) + " MB";
    }

    async function refreshFiles() {
        list.replaceChildren();

        try {
            if (!bucketId) {
                throw new Error("Bucket-ID fehlt.");
            }

            const result = await storage.listFiles({
                bucketId,
                queries: [
                    Appwrite.Query.limit(100)
                ]
            });

            if (result.files.length === 0) {
                const item = document.createElement("li");
                item.textContent = "Keine Dateien vorhanden.";
                list.appendChild(item);
                return;
            }

            for (const file of result.files) {
                const item = document.createElement("li");

                const name = document.createElement("strong");
                name.textContent = file.name;

                const size = document.createElement("p");
                size.textContent = formatBytes(file.sizeOriginal);

                item.append(name, size);
                list.appendChild(item);
            }
        } catch (error) {
            Nexoral.status(Nexoral.message(error), true);
        }
    }

    document.getElementById("refreshButton")
        .addEventListener("click", refreshFiles);

    document.getElementById("uploadButton")
        .addEventListener("click", async () => {
            const files = Array.from(input.files);
            const button = document.getElementById("uploadButton");

            if (!files.length) {
                uploadStatus.textContent =
                    "Bitte zuerst Dateien auswählen.";
                return;
            }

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

                document.getElementById("selectedFiles")
                    .textContent = "";

                await refreshFiles();
            } catch (error) {
                uploadStatus.textContent =
                    `${completed} Datei(en) erfolgreich. ` +
                    Nexoral.message(error);
            } finally {
                button.disabled = false;
            }
        });

    await refreshFiles();
})();
