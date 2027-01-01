"use strict";

const CONFIG = window.NEXORAL_CONFIG;

const fileList = document.getElementById("fileList");
const uploadFile = document.getElementById("uploadFile");
const uploadButton = document.getElementById("uploadButton");
const uploadStatus = document.getElementById("uploadStatus");

const previewPanel = document.getElementById("previewPanel");
const previewTitle = document.getElementById("previewTitle");
const previewContent = document.getElementById("previewContent");

let client;
let account;
let storage;

function formatSize(bytes) {
    const units = ["B", "KB", "MB", "GB"];

    let size = Number(bytes) || 0;
    let unit = 0;

    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit++;
    }

    return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function fileIcon(name) {
    const extension = name.split(".").pop().toLowerCase();

    if (["png", "jpg", "jpeg", "gif", "webp"].includes(extension)) {
        return "🖼️";
    }

    if (extension === "pdf") {
        return "📕";
    }

    if (["zip", "rar", "7z"].includes(extension)) {
        return "📦";
    }

    if (["mp4", "webm", "mov"].includes(extension)) {
        return "🎬";
    }

    if (["mp3", "wav", "ogg"].includes(extension)) {
        return "🎵";
    }

    return "📄";
}

function showMessage(element, message, type = "") {
    element.textContent = message;
    element.className = `message ${type}`;
}

function makeButton(text, handler, className = "") {
    const button = document.createElement("button");

    button.textContent = text;
    button.className = className;
    button.addEventListener("click", handler);

    return button;
}

async function initialize() {
    try {
        if (!CONFIG?.endpoint || !CONFIG?.projectId || !CONFIG?.bucketId) {
            throw new Error("Appwrite-Konfiguration fehlt.");
        }

        client = new Appwrite.Client()
            .setEndpoint(CONFIG.endpoint)
            .setProject(CONFIG.projectId);

        account = new Appwrite.Account(client);
        storage = new Appwrite.Storage(client);

        await account.get();

        await loadFiles();

    } catch (error) {
        showMessage(
            fileList,
            `Fehler: ${error.message}`,
            "error"
        );
    }
}

async function loadFiles() {
    showMessage(fileList, "Dateien werden geladen ...");

    try {
        const allFiles = [];
        let offset = 0;
        const limit = 100;

        while (true) {
            const result = await storage.listFiles({
                bucketId: CONFIG.bucketId,
                queries: [
                    Appwrite.Query.limit(limit),
                    Appwrite.Query.offset(offset)
                ]
            });

            allFiles.push(...result.files);

            offset += result.files.length;

            if (
                result.files.length === 0 ||
                offset >= result.total
            ) {
                break;
            }
        }

        fileList.replaceChildren();

        if (allFiles.length === 0) {
            showMessage(
                fileList,
                "Keine Dateien in der Warteschlange."
            );
            return;
        }

        for (const file of allFiles) {
            fileList.appendChild(createFileElement(file));
        }

    } catch (error) {
        showMessage(
            fileList,
            `Dateien konnten nicht geladen werden: ${error.message}`,
            "error"
        );
    }
}

function createFileElement(file) {
    const row = document.createElement("div");
    row.className = "file";

    const icon = document.createElement("div");
    icon.className = "file-icon";
    icon.textContent = fileIcon(file.name);

    const info = document.createElement("div");
    info.className = "file-info";

    const name = document.createElement("div");
    name.className = "file-name";
    name.textContent = file.name;

    const details = document.createElement("div");
    details.className = "file-details";

    details.textContent =
        `${formatSize(file.sizeOriginal)} · Warteschlange`;

    info.append(name, details);

    const actions = document.createElement("div");
    actions.className = "file-actions";

    const previewButton = makeButton(
        "Anzeigen",
        () => showPreview(file),
        "secondary"
    );

    const downloadButton = makeButton(
        "Herunterladen",
        () => downloadFile(file)
    );

    actions.append(previewButton, downloadButton);

    row.append(icon, info, actions);

    return row;
}

function downloadFile(file) {
    try {
        const url = storage.getFileDownload({
            bucketId: CONFIG.bucketId,
            fileId: file.$id
        });

        const link = document.createElement("a");

        link.href = url.toString();
        link.download = file.name;

        document.body.appendChild(link);
        link.click();
        link.remove();

    } catch (error) {
        alert(`Download fehlgeschlagen: ${error.message}`);
    }
}

function showPreview(file) {
    previewPanel.hidden = false;
    previewTitle.textContent = file.name;
    previewContent.replaceChildren();

    const mime = file.mimeType || "";

    if (mime.startsWith("image/")) {
        const image = document.createElement("img");

        image.className = "preview-image";
        image.alt = file.name;

        image.src = storage.getFileView({
            bucketId: CONFIG.bucketId,
            fileId: file.$id
        }).toString();

        previewContent.appendChild(image);

    } else {
        const message = document.createElement("p");
        message.className = "message";

        message.textContent =
            "Für diesen Dateityp gibt es noch keine Vorschau. " +
            "Du kannst die Datei herunterladen.";

        previewContent.appendChild(message);
    }

    previewPanel.scrollIntoView({
        behavior: "smooth"
    });
}

async function uploadSelectedFile() {
    const file = uploadFile.files[0];

    if (!file) {
        showMessage(
            uploadStatus,
            "Bitte zuerst eine Datei auswählen.",
            "error"
        );
        return;
    }

    uploadButton.disabled = true;

    showMessage(
        uploadStatus,
        `Lade ${file.name} hoch ...`
    );

    try {
        await storage.createFile({
            bucketId: CONFIG.bucketId,
            fileId: Appwrite.ID.unique(),
            file: file
        });

        showMessage(
            uploadStatus,
            "Datei erfolgreich hochgeladen!",
            "success"
        );

        uploadFile.value = "";

        await loadFiles();

    } catch (error) {
        showMessage(
            uploadStatus,
            `Upload fehlgeschlagen: ${error.message}`,
            "error"
        );

    } finally {
        uploadButton.disabled = false;
    }
}

document.getElementById("refreshButton")
    .addEventListener("click", loadFiles);

document.getElementById("uploadButton")
    .addEventListener("click", uploadSelectedFile);

document.getElementById("closePreview")
    .addEventListener("click", () => {
        previewPanel.hidden = true;
        previewContent.replaceChildren();
    });

initialize();
