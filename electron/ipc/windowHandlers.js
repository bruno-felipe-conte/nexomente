import { electronLog } from '../logger.js';
import electronPkg from "electron";
const { ipcMain, dialog, app } = electronPkg;
import path from "path";
import fs from "fs";
import { createErrorResponse, createSuccessResponse } from "./utils/errorResponse.js";
import { assertTrustedIpcSender } from "./utils/ipcSecurity.js";

const ALLOWED_CONFIG_KEYS = new Set([
  "theme",
  "locale",
  "vaultPath",
  "syncFolder",
  "aiProvider",
  "aiModel",
  "windowBounds",
  "notificationsEnabled",
  "embeddedModelPath",
]);
const ALLOWED_APP_PATHS = new Set(["userData", "documents", "downloads"]);
const MAX_CONFIG_VALUE_BYTES = 64 * 1024;

export function registerWindowHandlers(getMainWindow) {
  // Window controls
  ipcMain.handle("window:minimize", (event) => {
    assertTrustedIpcSender(event);
    getMainWindow()?.minimize();
    return createSuccessResponse({ success: true });
  });

  ipcMain.handle("window:maximize", (event) => {
    assertTrustedIpcSender(event);
    const win = getMainWindow();
    if (win?.isMaximized()) {
      win.unmaximize();
    } else {
      win?.maximize();
    }
    return createSuccessResponse({ success: true });
  });

  ipcMain.handle("window:close", (event) => {
    assertTrustedIpcSender(event);
    getMainWindow()?.close();
    return createSuccessResponse({ success: true });
  });

  ipcMain.handle("window:isMaximized", (event) => {
    assertTrustedIpcSender(event);
    return createSuccessResponse({ isMaximized: getMainWindow()?.isMaximized() || false });
  });

  // Config
  ipcMain.handle("config:get", async (event, key) => {
    assertTrustedIpcSender(event);
    const configPath = path.join(app.getPath("userData"), "config.json");
    try {
      if (key !== undefined && key !== null) {
        if (typeof key !== "string" || !ALLOWED_CONFIG_KEYS.has(key)) {
          return createErrorResponse(new Error(`Chave de configuração não permitida: ${String(key)}`), "ERR-SYS-003");
        }
      }
      if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
        if (key) return createSuccessResponse(config[key] ?? null);
        const filtered = {};
        for (const allowedKey of ALLOWED_CONFIG_KEYS) {
          if (allowedKey in config) filtered[allowedKey] = config[allowedKey];
        }
        return createSuccessResponse(filtered);
      }
    } catch (e) {
      electronLog.error("[CONFIG] Erro ao ler config:", e);
      return createErrorResponse(e);
    }
    return createSuccessResponse(null);
  });

  ipcMain.handle("config:set", async (event, key, value) => {
    assertTrustedIpcSender(event);
    if (typeof key !== "string" || !ALLOWED_CONFIG_KEYS.has(key)) {
      return createErrorResponse(new Error(`Chave de configuração não permitida: ${String(key)}`), "ERR-SYS-003");
    }
    let serializedValue;
    try {
      serializedValue = JSON.stringify(value ?? null);
    } catch {
      return createErrorResponse(new Error("Valor de configuração não serializável."), "ERR-SYS-003");
    }
    if (!serializedValue || Buffer.byteLength(serializedValue, "utf8") > MAX_CONFIG_VALUE_BYTES) {
      return createErrorResponse(new Error("Valor de configuração excede o limite de 64 KB."), "ERR-SYS-003");
    }

    const configPath = path.join(app.getPath("userData"), "config.json");
    try {
      let config = {};
      if (fs.existsSync(configPath)) {
        config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      }
      config[key] = value;
      const tmpPath = `${configPath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(config, null, 2), { encoding: "utf-8", mode: 0o600 });
      fs.renameSync(tmpPath, configPath);
      return createSuccessResponse({ success: true });
    } catch (e) {
      electronLog.error("[CONFIG] Erro ao gravar config:", e);
      return createErrorResponse(e);
    }
  });

  // Folder picker
  ipcMain.handle("dialog:selectFolder", async (event) => {
    assertTrustedIpcSender(event);
    const win = getMainWindow();
    const result = await dialog.showOpenDialog(win, {
      properties: ["openDirectory"],
      title: "Selecionar Pasta do Cofre",
    });
    return createSuccessResponse({ path: result.canceled ? null : result.filePaths[0] });
  });

  // Paths
  ipcMain.handle("app:getPath", (event, name) => {
    assertTrustedIpcSender(event);
    if (typeof name !== "string" || !ALLOWED_APP_PATHS.has(name)) {
      return createErrorResponse(new Error(`Caminho de sistema não permitido: ${String(name)}`), "ERR-SYS-003");
    }
    return createSuccessResponse({ path: app.getPath(name) });
  });
}

