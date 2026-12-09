import electronPkg from "electron";
import { electronLog } from "../logger.js";
import { createSecretsStorage } from "./secretsStorage.js";
import { assertTrustedIpcSender } from "./utils/ipcSecurity.js";

const { ipcMain, app, safeStorage } = electronPkg || {};

let storage = null;

function getStorage() {
  if (!storage) {
    storage = createSecretsStorage({
      userDataDir: app.getPath("userData"),
      safeStorage,
    });
  }
  return storage;
}

export function registerSecretsHandlers() {
  ipcMain.handle("secrets:get", async (event, key) => {
    try {
      assertTrustedIpcSender(event);
      const value = getStorage().get(key);
      return { success: true, value };
    } catch (error) {
      electronLog.warn("[SECRETS IPC] Falha em secrets:get:", error?.message || String(error));
      return { success: false, value: "", error: error?.message || String(error) };
    }
  });

  ipcMain.handle("secrets:set", async (event, key, value) => {
    try {
      assertTrustedIpcSender(event);
      return getStorage().set(key, value);
    } catch (error) {
      electronLog.warn("[SECRETS IPC] Falha em secrets:set:", error?.message || String(error));
      return { success: false, error: error?.message || String(error) };
    }
  });

  ipcMain.handle("secrets:delete", async (event, key) => {
    try {
      assertTrustedIpcSender(event);
      return getStorage().remove(key);
    } catch (error) {
      electronLog.warn("[SECRETS IPC] Falha em secrets:delete:", error?.message || String(error));
      return { success: false, error: error?.message || String(error) };
    }
  });
}
