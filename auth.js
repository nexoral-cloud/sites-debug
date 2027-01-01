"use strict";

const CONFIG = window.NEXORAL_CONFIG || {};

const Nexoral = (() => {
    let client;
    let account;
    let storage;

    function init() {
        if (!window.Appwrite) {
            throw new Error("Appwrite SDK konnte nicht geladen werden.");
        }

        if (!CONFIG.endpoint || !CONFIG.projectId) {
            throw new Error("Appwrite-Konfiguration fehlt.");
        }

        if (!client) {
            client = new Appwrite.Client()
                .setEndpoint(CONFIG.endpoint)
                .setProject(CONFIG.projectId);

            account = new Appwrite.Account(client);
            storage = new Appwrite.Storage(client);
        }

        return { client, account, storage };
    }

    function message(error) {
        return error?.message || "Unbekannter Fehler.";
    }

    function status(text, error = false) {
        const element = document.getElementById("status");

        if (!element) return;

        element.textContent = text;
        element.className =
            "status " + (error ? "error" : "success");
    }

    async function currentUser() {
        return init().account.get();
    }

    async function requireUser() {
        try {
            return await currentUser();
        } catch (error) {
            if (error.type === "user_more_factors_required") {
                location.replace("login.html");
            } else {
                location.replace("login.html");
            }

            return null;
        }
    }

    async function login(email, password) {
        return init().account.createEmailPasswordSession({
            email,
            password
        });
    }

    async function register(name, email, password) {
        return init().account.create({
            userId: Appwrite.ID.unique(),
            name,
            email,
            password
        });
    }

    async function logout() {
        await init().account.deleteSession({
            sessionId: "current"
        });

        location.replace("login.html");
    }

    async function sendVerification() {
        return init().account.createVerification({
            url: new URL(
                "email_verifyed.html",
                location.href
            ).href
        });
    }

    async function verifyEmail(userId, secret) {
        return init().account.updateVerification({
            userId,
            secret
        });
    }

    async function sendRecovery(email) {
        return init().account.createRecovery({
            email,
            url: new URL(
                "verfification.html",
                location.href
            ).href
        });
    }

    async function finishRecovery(userId, secret, password) {
        return init().account.updateRecovery({
            userId,
            secret,
            password
        });
    }

    async function changePassword(oldPassword, password) {
        return init().account.updatePassword({
            oldPassword,
            password
        });
    }

    function bindLogout() {
        const button = document.getElementById("logout");

        if (!button) return;

        button.addEventListener("click", async () => {
            button.disabled = true;

            try {
                await logout();
            } catch (error) {
                status(message(error), true);
                button.disabled = false;
            }
        });
    }

    return {
        init,
        message,
        status,
        currentUser,
        requireUser,
        login,
        register,
        logout,
        sendVerification,
        verifyEmail,
        sendRecovery,
        finishRecovery,
        changePassword,
        bindLogout
    };
})();
