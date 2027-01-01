"use strict";

const NexoralCatalog = (() => {
    function getDatabase() {
        const { client } = Nexoral.init();

        return new Appwrite.TablesDB(client);
    }

    function checkConfig() {
        if (!CONFIG.databaseId || !CONFIG.filesTable) {
            throw new Error(
                "Dateikatalog ist noch nicht konfiguriert."
            );
        }
    }

    async function listFiles() {
        checkConfig();

        const database = getDatabase();

        const result = await database.listRows({
            databaseId: CONFIG.databaseId,
            tableId: CONFIG.filesTable,
            queries: [
                Appwrite.Query.limit(100)
            ]
        });

        return result.rows;
    }

    async function getFile(fileId) {
        checkConfig();

        const database = getDatabase();

        return database.getRow({
            databaseId: CONFIG.databaseId,
            tableId: CONFIG.filesTable,
            rowId: fileId
        });
    }

    function formatSize(bytes) {
        const size = Number(bytes);

        if (!Number.isFinite(size) || size < 0) {
            return "Unbekannt";
        }

        if (size < 1024) {
            return size + " B";
        }

        if (size < 1048576) {
            return (size / 1024).toFixed(1) + " KB";
        }

        if (size < 1073741824) {
            return (size / 1048576).toFixed(1) + " MB";
        }

        return (size / 1073741824).toFixed(2) + " GB";
    }

    return {
        listFiles,
        getFile,
        formatSize
    };
})();
