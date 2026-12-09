import electronPkg from "electron";
import { createDiagnosticsStorage } from "./diagnosticsStorage.js";
import { assertTrustedIpcSender } from "./utils/ipcSecurity.js";

const { ipcMain, app } = electronPkg || {};

let storage = null;
let windowGetter = () => null;
let isHandlingRecord = false;

function getStorage() {
  if (!storage) {
    storage = createDiagnosticsStorage({ userDataDir: app.getPath("userData") });
  }
  return storage;
}

/**
 * Persiste um erro do processo principal e notifica o renderer se a janela estiver ativa.
 */
export function recordMainError(payload) {
  if (isHandlingRecord) return null;
  isHandlingRecord = true;
  try {
    const saved = getStorage().append({
      source: "electron-main",
      ...payload,
    });
    const win = windowGetter?.();
    if (win && !win.isDestroyed?.() && win.webContents) {
      win.webContents.send("diagnostics:error", saved);
    }
    return saved;
  } catch {
    return null;
  } finally {
    isHandlingRecord = false;
  }
}

export function registerDiagnosticsHandlers(getMainWindow) {
  windowGetter = typeof getMainWindow === "function" ? getMainWindow : () => null;

  ipcMain.handle("diagnostics:list", async (event) => {
    try {
      assertTrustedIpcSender(event);
      const entries = getStorage().list();
      return { success: true, entries };
    } catch (error) {
      return { success: false, entries: [], error: error?.message || String(error) };
    }
  });

  ipcMain.handle("diagnostics:record", async (event, entry) => {
    try {
      assertTrustedIpcSender(event);
      if (!entry || typeof entry !== "object") {
        return { success: false, error: "Registro diagnóstico inválido" };
      }
      const saved = getStorage().append(entry);
      return { success: true, entry: saved };
    } catch (error) {
      return { success: false, error: error?.message || String(error) };
    }
  });

  ipcMain.handle("diagnostics:clear", async (event) => {
    try {
      assertTrustedIpcSender(event);
      return getStorage().clear();
    } catch (error) {
      return { success: false, error: error?.message || String(error) };
    }
  });
}
