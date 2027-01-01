"use strict";

const CONFIG = window.NEXORAL_CONFIG;

const client = new Appwrite.Client()
    .setEndpoint(CONFIG.endpoint)
    .setProject(CONFIG.projectId);

const account = new Appwrite.Account(client);
const storage = new Appwrite.Storage(client);
const tables = new Appwrite.TablesDB(client);

const fileInput = document.getElementById("fileInput");
const selectButton = document.getElementById("selectButton");
const uploadButton = document.getElementById("uploadButton");
const selectedFiles = document.getElementById("selectedFiles");
const uploadStatus = document.getElementById("uploadStatus");
const dropZone = document.getElementById("dropZone");

const managerList = document.getElementById("managerList");
const queueList = document.getElementById("queueList");

const progress = document.getElementById("progress");
const progressBar = document.getElementById("progressBar");

let filesToUpload = [];

function formatSize(bytes) {
    const units = ["B", "KB", "MB", "GB"];

    let size = Number(bytes) || 0;
    let index = 0;

    while (size >= 1024 && index < units.length - 1) {
        size /= 1024;
        index++;
    }

    return `${size.toFixed(index ? 1 : 0)} ${units[index]}`;
}

function getIcon(name) {
    const ext = name.split(".").pop().toLowerCase();

    if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) {
        return "🖼️";
    }

    if (ext === "pdf") return "📕";

    if (["zip", "rar", "7z"].includes(ext)) {
        return "📦";
    }

    if (["mp4", "webm"].includes(ext)) {
        return "🎬";
    }

    return "📄";
}

function setMessage(element, message, error = false) {
    element.textContent = message;
    element.className = error ? "status error" : "status";
}

function showEmpty(element, text) {
    element.replaceChildren();

    const div = document.createElement("div");
    div.className = "empty";
    div.textContent = text;

    element.appendChild(div);
}

function createButton(text, callback, secondary = false) {
    const button = document.createElement("button");

    button.className = secondary
        ? "btn btn-secondary"
        : "btn";

    button.textContent = text;
    button.addEventListener("click", callback);

    return button;
}

function createFileRow(name, size, status, actions = []) {
    const row = document.createElement("div");
    row.className = "file-row";

    const icon = document.createElement("div");
    icon.className = "file-icon";
    icon.textContent = getIcon(name);

    const info = document.createElement("div");
    info.className = "file-info";

    const title = document.createElement("div");
    title.className = "file-name";
    title.textContent = name;

    const meta = document.createElement("div");
    meta.className = "file-meta";
    meta.textContent = `${formatSize(size)} · ${status}`;

    info.append(title, meta);

    const actionBox = document.createElement("div");
    actionBox.className = "file-actions";

    for (const action of actions) {
        actionBox.appendChild(action);
    }

    row.append(icon, info, actionBox);

    return row;
}

// ========================================
// THEME
// ========================================

const themeButton = document.getElementById("themeButton");

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;

    localStorage.setItem("nexoral-theme", theme);

    themeButton.textContent =
        theme === "dark" ? "☀️ Hell" : "🌙 Dunkel";
}

applyTheme(
    localStorage.getItem("nexoral-theme") || "light"
);

themeButton.addEventListener("click", () => {
    const current = document.documentElement.dataset.theme;

    applyTheme(current === "dark" ? "light" : "dark");
});

// ========================================
// UPLOAD
// ========================================

function updateSelectedFiles() {
    if (filesToUpload.length === 0) {
        selectedFiles.textContent =
            "Noch keine Dateien ausgewählt";

        uploadButton.disabled = true;
        return;
    }

    selectedFiles.textContent =
        filesToUpload.map(file => file.name).join(", ");

    uploadButton.disabled = false;
}

selectButton.addEventListener("click", () => {
    fileInput.click();
});

fileInput.addEventListener("change", () => {
    filesToUpload = Array.from(fileInput.files);
    updateSelectedFiles();
});

dropZone.addEventListener("dragover", event => {
    event.preventDefault();
    dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", event => {
    event.preventDefault();

    dropZone.classList.remove("dragover");

    filesToUpload = Array.from(event.dataTransfer.files);
    updateSelectedFiles();
});

uploadButton.addEventListener("click", async () => {
    if (filesToUpload.length === 0) return;

    uploadButton.disabled = true;
    selectButton.disabled = true;

    progress.style.display = "block";
    progressBar.style.width = "0%";

    let completed = 0;

    try {
        for (const file of filesToUpload) {
            setMessage(
                uploadStatus,
                `Lade hoch: ${file.name}`
            );

            await storage.createFile({
                bucketId: CONFIG.bucketId,
                fileId: Appwrite.ID.unique(),
                file
            });

            completed++;

            const percent = Math.round(
                completed / filesToUpload.length * 100
            );

            progressBar.style.width = percent + "%";
        }

        setMessage(
            uploadStatus,
            "Alle Dateien erfolgreich hochgeladen!"
        );

        filesToUpload = [];
        fileInput.value = "";

        updateSelectedFiles();

        await loadQueue();

    } catch (error) {
        setMessage(
            uploadStatus,
            `Upload fehlgeschlagen: ${error.message}`,
            true
        );

    } finally {
        selectButton.disabled = false;
        uploadButton.disabled = filesToUpload.length === 0;
    }
});

// ========================================
// WARTESCHLANGE
// ========================================

async function loadQueue() {
    showEmpty(queueList, "Warteschlange wird geladen ...");

    try {
        const result = await storage.listFiles({
            bucketId: CONFIG.bucketId,
            queries: [
                Appwrite.Query.limit(100)
            ]
        });

        queueList.replaceChildren();

        if (result.files.length === 0) {
            showEmpty(queueList, "Warteschlange ist leer.");
            return;
        }

        for (const file of result.files) {
            const downloadButton = createButton(
                "Herunterladen",
                () => {
                    const url = storage.getFileDownload({
                        bucketId: CONFIG.bucketId,
                        fileId: file.$id
                    });

                    window.open(url.toString(), "_blank");
                }
            );

            const row = createFileRow(
                file.name,
                file.sizeOriginal,
                "Wartet auf Mini-PC",
                [downloadButton]
            );

            queueList.appendChild(row);
        }

    } catch (error) {
        showEmpty(
            queueList,
            `Fehler: ${error.message}`
        );
    }
}

// ========================================
// DATEIMANAGER
// ========================================

async function loadManager() {
    showEmpty(managerList, "Dateien werden geladen ...");

    if (!CONFIG.databaseId || !CONFIG.filesTable) {
        showEmpty(
            managerList,
            "Dateikatalog ist noch nicht konfiguriert."
        );
        return;
    }

    try {
        const result = await tables.listRows({
            databaseId: CONFIG.databaseId,
            tableId: CONFIG.filesTable,
            queries: [
                Appwrite.Query.limit(100)
            ]
        });

        managerList.replaceChildren();

        if (result.rows.length === 0) {
            showEmpty(
                managerList,
                "Noch keine gespeicherten Dateien."
            );
            return;
        }

        for (const file of result.rows) {
            const downloadButton = createButton(
                "Herunterladen",
                () => {
                    alert(
                        "Diese Datei liegt auf dem Mini-PC. " +
                        "Der sichere Download-Dienst fehlt noch."
                    );
                }
            );

            downloadButton.disabled = true;

            const row = createFileRow(
                file.name,
                file.size,
                file.status || "Gespeichert",
                [downloadButton]
            );

            managerList.appendChild(row);
        }

    } catch (error) {
        showEmpty(
            managerList,
            `Dateikatalog-Fehler: ${error.message}`
        );
    }
}

// ========================================
// START
// ========================================

document.getElementById("refreshFiles")
    .addEventListener("click", loadManager);

document.getElementById("refreshQueue")
    .addEventListener("click", loadQueue);

async function start() {
    try {
        await account.get();

        await Promise.all([
            loadManager(),
            loadQueue()
        ]);

    } catch (error) {
        showEmpty(
            managerList,
            "Bitte melde dich zuerst an."
        );

        showEmpty(
            queueList,
            "Bitte melde dich zuerst an."
        );
    }
}

start();
