"use strict";

// ========================================
// NEXORAL CLOUD - CLOUD MANAGER
// ========================================

const CONFIG = window.NEXORAL_CONFIG || {};

let client = null;
let account = null;
let storage = null;
let tables = null;

let filesToUpload = [];
let isUploading = false;

// ========================================
// ELEMENTE
// ========================================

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

const themeButton = document.getElementById("themeButton");
const refreshFiles = document.getElementById("refreshFiles");
const refreshQueue = document.getElementById("refreshQueue");

// ========================================
// HILFSFUNKTIONEN
// ========================================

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

function showEmpty(element, text, isError = false) {
    if (!element) return;

    element.replaceChildren();

    const div = document.createElement("div");
    div.className = isError ? "empty error" : "empty";
    div.textContent = text;

    element.appendChild(div);
}

function setMessage(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.className = isError ? "status error" : "status";
}

function createButton(text, callback, secondary = false) {
    const button = document.createElement("button");

    button.type = "button";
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
// HELL / DUNKEL
// ========================================

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;

    try {
        localStorage.setItem("nexoral-theme", theme);
    } catch (error) {
        console.warn("Theme konnte nicht gespeichert werden:", error);
    }

    if (themeButton) {
        themeButton.textContent =
            theme === "dark" ? "☀️ Hell" : "🌙 Dunkel";
    }
}

function initTheme() {
    let savedTheme = "light";

    try {
        savedTheme = localStorage.getItem("nexoral-theme") || "light";
    } catch (error) {
        console.warn(error);
    }

    applyTheme(savedTheme);

    if (themeButton) {
        themeButton.addEventListener("click", () => {
            const current = document.documentElement.dataset.theme;

            applyTheme(current === "dark" ? "light" : "dark");
        });
    }
}

// ========================================
// APPWRITE
// ========================================

function initAppwrite() {
    if (!window.Appwrite) {
        throw new Error(
            "Appwrite SDK wurde nicht geladen. " +
            "Prüfe die Internetverbindung oder das CDN."
        );
    }

    if (!CONFIG.endpoint || !CONFIG.projectId || !CONFIG.bucketId) {
        throw new Error(
            "config.js fehlt oder enthält keine gültige " +
            "Appwrite-Konfiguration."
        );
    }

    client = new Appwrite.Client()
        .setEndpoint(CONFIG.endpoint)
        .setProject(CONFIG.projectId);

    account = new Appwrite.Account(client);
    storage = new Appwrite.Storage(client);
    tables = new Appwrite.TablesDB(client);
}

// ========================================
// DATEIAUSWAHL
// ========================================

function updateSelectedFiles() {
    if (!selectedFiles || !uploadButton) return;

    if (filesToUpload.length === 0) {
        selectedFiles.textContent =
            "Noch keine Dateien ausgewählt";

        uploadButton.disabled = true;
        return;
    }

    selectedFiles.textContent =
        filesToUpload.map(file => file.name).join(", ");

    uploadButton.disabled = isUploading;
}

function initUploadButtons() {
    if (selectButton && fileInput) {
        selectButton.addEventListener("click", () => {
            fileInput.click();
        });

        fileInput.addEventListener("change", () => {
            filesToUpload = Array.from(fileInput.files);
            updateSelectedFiles();
        });
    }

    if (dropZone) {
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
    }

    if (uploadButton) {
        uploadButton.addEventListener("click", uploadFiles);
    }
}

// ========================================
// UPLOAD
// ========================================

async function uploadFiles() {
    if (isUploading || filesToUpload.length === 0) return;

    if (!storage) {
        setMessage(
            uploadStatus,
            "Appwrite ist nicht verbunden.",
            true
        );
        return;
    }

    isUploading = true;
    uploadButton.disabled = true;
    selectButton.disabled = true;

    progress.style.display = "block";
    progressBar.style.width = "0%";

    const selected = [...filesToUpload];
    let completed = 0;

    try {
        for (const file of selected) {
            setMessage(uploadStatus, `Lade hoch: ${file.name}`);

            await storage.createFile({
                bucketId: CONFIG.bucketId,
                fileId: Appwrite.ID.unique(),
                file
            });

            completed++;

            progressBar.style.width =
                Math.round(completed / selected.length * 100) + "%";
        }

        filesToUpload = [];
        fileInput.value = "";

        setMessage(
            uploadStatus,
            `${completed} Datei(en) erfolgreich hochgeladen!`
        );

        await loadQueue();

    } catch (error) {
        setMessage(
            uploadStatus,
            `Upload fehlgeschlagen: ${error.message}`,
            true
        );

    } finally {
        isUploading = false;
        selectButton.disabled = false;
        updateSelectedFiles();
    }
}

// ========================================
// WARTESCHLANGE
// ========================================

async function loadQueue() {
    showEmpty(queueList, "Warteschlange wird geladen ...");

    if (!storage) {
        showEmpty(
            queueList,
            "Appwrite ist nicht verbunden.",
            true
        );
        return;
    }

    try {
        const result = await storage.listFiles({
            bucketId: CONFIG.bucketId,
            queries: [
                Appwrite.Query.limit(100)
            ]
        });

        queueList.replaceChildren();

        if (!result.files || result.files.length === 0) {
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

            queueList.appendChild(
                createFileRow(
                    file.name,
                    file.sizeOriginal,
                    "Wartet auf Mini-PC",
                    [downloadButton]
                )
            );
        }

    } catch (error) {
        showEmpty(
            queueList,
            `Warteschlangen-Fehler: ${error.message}`,
            true
        );
    }
}

// ========================================
// DATEIMANAGER
// ========================================

async function loadManager() {
    showEmpty(managerList, "Dateien werden geladen ...");

    if (!tables) {
        showEmpty(
            managerList,
            "Appwrite ist nicht verbunden.",
            true
        );
        return;
    }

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

        if (!result.rows || result.rows.length === 0) {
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

            managerList.appendChild(
                createFileRow(
                    file.name,
                    file.size,
                    file.status || "Gespeichert",
                    [downloadButton]
                )
            );
        }

    } catch (error) {
        showEmpty(
            managerList,
            `Dateikatalog-Fehler: ${error.message}`,
            true
        );
    }
}

// ========================================
// AKTUALISIEREN
// ========================================

function initRefreshButtons() {
    if (refreshFiles) {
        refreshFiles.addEventListener("click", loadManager);
    }

    if (refreshQueue) {
        refreshQueue.addEventListener("click", loadQueue);
    }
}

// ========================================
// START
// ========================================

async function start() {
    initTheme();
    initUploadButtons();
    initRefreshButtons();

    try {
        initAppwrite();

        await account.get();

        await Promise.all([
            loadManager(),
            loadQueue()
        ]);

    } catch (error) {
        console.error("Nexoral Cloud:", error);

        showEmpty(
            managerList,
            `Fehler: ${error.message}`,
            true
        );

        showEmpty(
            queueList,
            `Fehler: ${error.message}`,
            true
        );
    }
}

start();
