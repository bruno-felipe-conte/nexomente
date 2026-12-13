import electronPkg from "electron";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { electronLog } from "../logger.js";
import { createVaultStorage } from "./vaultStorage.js";
import { assertTrustedIpcSender } from "./utils/ipcSecurity.js";

const { ipcMain, app } = electronPkg || {};
const __dirname = path.dirname(fileURLToPath(import.meta.url));

let storage = null;

function getStorage() {
  if (!storage) {
    storage = createVaultStorage({ userDataDir: app.getPath("userData") });
  }
  return storage;
}

export function registerVaultHandlers() {
  ipcMain.handle("vault:load", async (event) => {
    try {
      assertTrustedIpcSender(event);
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
      electronLog.error("[VAULT IPC] Falha em vault:load:", error);
      return { success: false, error: error?.message || String(error) };
    }
  });

  ipcMain.handle("vault:save", async (event, bytes) => {
    try {
      assertTrustedIpcSender(event);
      return await getStorage().save(bytes);
    } catch (error) {
      electronLog.error("[VAULT IPC] Falha em vault:save:", error);
      return { success: false, error: error?.message || String(error) };
    }
  });

  ipcMain.handle("vault:purge", async (event) => {
    try {
      assertTrustedIpcSender(event);
      return getStorage().purge();
    } catch (error) {
      electronLog.error("[VAULT IPC] Falha em vault:purge:", error);
      return { success: false, error: error?.message || String(error) };
    }
  });

  ipcMain.handle("vault:loadWasm", async (event) => {
    try {
      assertTrustedIpcSender(event);
      const candidates = [
        path.resolve(__dirname, "../../dist/sql-wasm.wasm"),
        path.resolve(__dirname, "../../public/sql-wasm.wasm"),
      ];
      const wasmPath = candidates.find((p) => fs.existsSync(p));
      if (!wasmPath) {
        return { success: false, error: "Arquivo sql-wasm.wasm não encontrado no pacote Electron." };
      }
      const buf = fs.readFileSync(wasmPath);
      return { success: true, bytes: new Uint8Array(buf) };
    } catch (error) {
      electronLog.error("[VAULT IPC] Falha em vault:loadWasm:", error);
      return { success: false, error: error?.message || String(error) };
    }
  });
}
