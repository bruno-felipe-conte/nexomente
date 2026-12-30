const { contextBridge, ipcRenderer } = require('electron');

const STREAM_CHANNEL_PREFIX = 'ai:stream:';

function assertAllowedStreamChannel(channel) {
  if (typeof channel !== 'string' || !channel.startsWith(STREAM_CHANNEL_PREFIX)) {
    throw new Error(`Canal IPC nao permitido: ${String(channel)}`);
  }
}

contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),

  // Config
  getConfig: (key) => ipcRenderer.invoke('config:get', key),
  setConfig: (key, value) => ipcRenderer.invoke('config:set', key, value),

  // Dialogs
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),

  // Vault - persistencia binaria real (nexomente-vault.sqlite em userData)
  vaultLoad: () => ipcRenderer.invoke('vault:load'),
  vaultSave: (bytes) => ipcRenderer.invoke('vault:save', bytes),
  vaultPurge: () => ipcRenderer.invoke('vault:purge'),
  vaultLoadWasm: () => ipcRenderer.invoke('vault:loadWasm'),

  // App
  getPath: (name) => ipcRenderer.invoke('app:getPath', name),

  // AI Bridge
  embeddedChat: (payload) => ipcRenderer.invoke('ai:embeddedChat', payload),
  getHardwareInfo: () => ipcRenderer.invoke('ai:getHardwareInfo'),
  getContextStats: () => ipcRenderer.invoke('ai:getContextStats'),

  // Streaming de IA local: allowlist estrita + cleanup do listener
  on: (channel, callback) => {
    assertAllowedStreamChannel(channel);
    if (typeof callback !== 'function') {
      throw new Error('Callback de stream invalido');
    }
    const listener = (event, data) => callback(event, data);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },

  // Diagnostics & Error History (E14)
  diagnosticsList: () => ipcRenderer.invoke('diagnostics:list'),
  diagnosticsRecord: (entry) => ipcRenderer.invoke('diagnostics:record', entry),
  diagnosticsClear: () => ipcRenderer.invoke('diagnostics:clear'),
  onDiagnosticError: (callback) => {
    if (typeof callback !== 'function') {
      throw new Error('Callback de diagnostico invalido');
    }
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('diagnostics:error', listener);
    return () => ipcRenderer.removeListener('diagnostics:error', listener);
  },

  // Audio & Speech
  synthesizeSpeech: (payload) => ipcRenderer.invoke('audio:synthesizeSpeech', payload),

  // Secrets (OS-backed safeStorage — E17 / SEC-04)
  secretsGet: (key) => ipcRenderer.invoke('secrets:get', key),
  secretsSet: (key, value) => ipcRenderer.invoke('secrets:set', key, value),
  secretsDelete: (key) => ipcRenderer.invoke('secrets:delete', key),

  // Sync E2EE user-owned (E27 / BUR-30)
  syncReadFile: () => ipcRenderer.invoke('sync:readFile'),
  syncWriteFile: (content) => ipcRenderer.invoke('sync:writeFile', content),
});
