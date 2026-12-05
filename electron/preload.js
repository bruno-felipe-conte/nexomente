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

  // Database - Notas
  dbNotasGetAll: () => ipcRenderer.invoke('db-notas:getAll'),
  dbNotasGetById: (id) => ipcRenderer.invoke('db-notas:getById', id),
  dbNotasCreate: (nota) => ipcRenderer.invoke('db-notas:create', nota),
  dbNotasUpdate: (id, updates) => ipcRenderer.invoke('db-notas:update', { id, updates }),
  dbNotasDelete: (id) => ipcRenderer.invoke('db-notas:delete', id),

  // Database - Pastas
  dbPastasGetAll: () => ipcRenderer.invoke('db-pastas:getAll'),
  dbPastasCreate: (pasta) => ipcRenderer.invoke('db-pastas:create', pasta),

  // Database - Materias
  dbMateriasGetAll: () => ipcRenderer.invoke('db-materias:getAll'),
  dbMateriasCreate: (materia) => ipcRenderer.invoke('db-materias:create', materia),

  // Database - Sessoes
  dbSessoesGetAll: () => ipcRenderer.invoke('db-sessoes:getAll'),
  dbSessoesCreate: (sessao) => ipcRenderer.invoke('db-sessoes:create', sessao),
  dbSessoesCompletar: (id) => ipcRenderer.invoke('db-sessoes:completar', id),

  // Database - Flashcards
  dbFlashcardsGetAll: () => ipcRenderer.invoke('db-flashcards:getAll'),
  dbFlashcardsGetParaRevisao: () => ipcRenderer.invoke('db-flashcards:getParaRevisao'),
  dbFlashcardsCreate: (card) => ipcRenderer.invoke('db-flashcards:create', card),
  dbFlashcardsRevisar: (id, qualidade) => ipcRenderer.invoke('db-flashcards:revisar', { id, qualidade }),
  dbFlashcardsUpdate: (id, updates) => ipcRenderer.invoke('db-flashcards:update', { id, updates }),
  dbFlashcardsDelete: (id) => ipcRenderer.invoke('db-flashcards:delete', id),

  // Database - XP
  dbXpGetTotal: () => ipcRenderer.invoke('db-xp:getTotal'),
  dbXpAdd: (xp, motivo, source_type, source_id) => ipcRenderer.invoke('db-xp:add', { xp, motivo, source_type, source_id }),

  // Database - Poemas
  dbPoemasGetAll: () => ipcRenderer.invoke('db-poemas:getAll'),
  dbPoemasGetById: (id) => ipcRenderer.invoke('db-poemas:getById', id),
  dbPoemasCreate: (poema) => ipcRenderer.invoke('db-poemas:create', poema),
  dbPoemasUpdate: (id, updates) => ipcRenderer.invoke('db-poemas:update', { id, updates }),
  dbPoemasDelete: (id) => ipcRenderer.invoke('db-poemas:delete', id),
  dbPoemasRecordRecitacao: (id) => ipcRenderer.invoke('db-poemas:recordRecitacao', id),

  // Vault - persistencia binaria real (nexomente-vault.sqlite em userData)
  vaultLoad: () => ipcRenderer.invoke('vault:load'),
  vaultSave: (bytes) => ipcRenderer.invoke('vault:save', bytes),
  vaultPurge: () => ipcRenderer.invoke('vault:purge'),

  // App
  getPath: (name) => ipcRenderer.invoke('app:getPath', name),
  getDbPath: () => ipcRenderer.invoke('db:getPath'),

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

  // Audio & Speech
  synthesizeSpeech: (payload) => ipcRenderer.invoke('audio:synthesizeSpeech', payload),
});
