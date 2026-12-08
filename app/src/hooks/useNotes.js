import { useState, useCallback, useMemo } from 'react';
import { useDBStore } from '../store/useDBStore';
import { LocalStorageAdapter } from '../lib/storage/localAdapter';
import { enqueueNote } from '../lib/ai/tagQueueService.js';

const notasStorage = new LocalStorageAdapter('notas', []);
const pastasStorage = new LocalStorageAdapter('pastas', []);

function generateId() {
  return `nota_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function useNotes() {
  const version = useDBStore((s) => s.version);
  const Notas = useDBStore((s) => s.Notas);
  const dbLoading = useDBStore((s) => s.loading);
  const db = useDBStore((s) => s.db);
  const [localNotas, setLocalNotas] = useState(() => notasStorage.getAll());

  const isDBReady = Boolean(Notas && !dbLoading && db && typeof Notas.getAll === 'function');
  // Memoiza para evitar queries SQLite WASM síncronas e novas referências em renders sem alteração do DB
  const notas = useMemo(() => {
    if (!isDBReady) return localNotas;
    void version;
    return (typeof Notas.getAllSummaries === 'function' ? Notas.getAllSummaries() : Notas.getAll()) || [];
  }, [isDBReady, Notas, version, localNotas]);
  const loading = isDBReady ? dbLoading : false;

  const persistLocal = useCallback((updater) => {
    setLocalNotas(prev => {
      const updated = typeof updater === 'function' ? updater(prev) : updater;
      notasStorage.saveAll(updated);
      return updated;
    });
  }, []);

  const create = useCallback((data = {}) => {
    if (isDBReady) {
      const id = Notas.create({
        titulo: data.titulo || 'Nova Nota',
        tipo: data.tipo || 'nota',
        conteudo: data.conteudo || '',
        tags: data.tags || [],
        pasta_id: data.pasta_id || 'pasta_raiz',
        status: data.status || 'ativo'
      });
      if (id) {
        enqueueNote(id, { titulo: data.titulo, conteudo: data.conteudo }).catch(() => {});
      }
      return id;
    }
    const id = generateId();
    const now = new Date().toISOString();
    const nova = {
      id,
      titulo: data.titulo || 'Nova Nota',
      tipo: data.tipo || 'nota',
      conteudo: data.conteudo || '',
      tags: data.tags || [],
      pasta_id: data.pasta_id || 'pasta_raiz',
      status: data.status || 'ativo',
      criado_em: now,
      atualizado_em: now
    };
    persistLocal(prev => [nova, ...prev]);
    return id;
  }, [isDBReady, Notas, persistLocal]);

  const update = useCallback((id, updates) => {
    if (isDBReady) {
      return Notas.update(id, updates);
    }
    persistLocal(prev => prev.map(n =>
      n.id === id ? { ...n, ...updates, atualizado_em: new Date().toISOString() } : n
    ));
    return true;
  }, [isDBReady, Notas, persistLocal]);

  const remove = useCallback((id) => {
    if (isDBReady) {
      return Notas.delete(id);
    }
    persistLocal(prev => prev.filter(n => n.id !== id));
    return true;
  }, [isDBReady, Notas, persistLocal]);

  const getById = useCallback((id) => {
    if (isDBReady) {
      return Notas.getById(id);
    }
    return notasStorage.getById(id);
  }, [isDBReady, Notas]);

  const search = useCallback((query) => {
    const list = isDBReady ? (Notas.getAll() || []) : notasStorage.getAll();
    if (!query) return list;
    const q = query.toLowerCase();
    return list.filter(n =>
      (n.titulo || '').toLowerCase().includes(q) ||
      (n.conteudo || '').toLowerCase().includes(q) ||
      (n.tags || []).some(t => t.toLowerCase().includes(q))
    );
  }, [isDBReady, Notas]);

  const addTag = useCallback((id, tag) => {
    const nota = getById(id);
    if (!nota) return;
    const tags = nota.tags || [];
    if (tags.includes(tag)) return;
    update(id, { tags: [...tags, tag] });
  }, [getById, update]);

  const removeTag = useCallback((id, tag) => {
    const nota = getById(id);
    if (!nota) return;
    const tags = (nota.tags || []).filter(t => t !== tag);
    update(id, { tags });
  }, [getById, update]);

  return {
    notas,
    loading,
    create,
    update,
    remove,
    getById,
    search,
    getAllSummaries: Notas?.getAllSummaries,
    addTag,
    removeTag,
    count: notas.length
  };
}

export function usePastas() {
  const version = useDBStore((s) => s.version);
  const Pastas = useDBStore((s) => s.Pastas);
  const dbLoading = useDBStore((s) => s.loading);
  const db = useDBStore((s) => s.db);
  const [localPastas, setLocalPastas] = useState(() => pastasStorage.getAll());

  const isDBReady = Boolean(Pastas && !dbLoading && db && typeof Pastas.getAll === 'function');
  const pastas = useMemo(() => {
    if (!isDBReady) return localPastas;
    void version;
    return Pastas.getAll() || [];
  }, [isDBReady, Pastas, version, localPastas]);

  const create = useCallback((data = {}) => {
    if (isDBReady) {
      return Pastas.create({
        nome: data.nome || 'Nova Pasta',
        cor: data.cor || '#6C63FF',
        icone: data.icone || 'folder'
      });
    }
    const id = data.id || `pasta_${Date.now()}`;
    const nova = {
      id,
      nome: data.nome || 'Nova Pasta',
      tipo: data.tipo || 'pasta_raiz',
      cor: data.cor || '#6C63FF',
      icone: data.icone || 'folder'
    };
    setLocalPastas(prev => {
      const updated = [...prev, nova];
      pastasStorage.saveAll(updated);
      return updated;
    });
    return id;
  }, [isDBReady, Pastas]);

  return {
    pastas,
    create
  };
}