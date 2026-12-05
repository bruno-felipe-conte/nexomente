import electronPkg from "electron";
import { createVaultStorage } from "./vaultStorage.js";

const { ipcMain, app } = electronPkg || {};

let storage = null;

function getStorage() {
  if (!storage) {
    storage = createVaultStorage({ userDataDir: app.getPath("userData") });
  }
  return storage;
}

export function registerVaultHandlers() {
  ipcMain.handle("vault:load", async () => {
    try {
      const snapshot = getStorage().load();
      if (!snapshot) {
        return { success: true, bytes: null, size: 0, source: null };
      }
      return {
        success: true,
        bytes: snapshot.bytes,
        size: snapshot.size,
        source: snapshot.source,
        updatedAt: snapshot.updatedAt,
      };
    } catch (error) {
      return { success: false, error: error?.message || String(error) };
    }
  });

  ipcMain.handle("vault:save", async (event, bytes) => {
    try {
      return await getStorage().save(bytes);
    } catch (error) {
      return { success: false, error: error?.message || String(error) };
    }
  });

  ipcMain.handle("vault:purge", async () => {
    try {
      return getStorage().purge();
    } catch (error) {
      return { success: false, error: error?.message || String(error) };
    }
  });
}
