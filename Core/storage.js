/*!
 * Officework — Core / storage.js
 * Промисифицированная обёртка над IndexedDB (БД officework, стор drafts,
 * индекс byTool) с фолбэком в память при недоступности IndexedDB,
 * настройки и последние файлы в localStorage (префикс ow:), автосохранение.
 * IIFE, экспортирует window.OW.storage.
 */
(function () {
  'use strict';

  const OW = window.OW;
  const DB_NAME = 'officework';
  const DB_VERSION = 1;
  const STORE = 'drafts';
  const SETTINGS_PREFIX = 'ow:';
  const RECENT_KEY = 'ow:recent';

  /* ---------- IndexedDB: низкий уровень ---------- */

  /** @type {Promise<IDBDatabase>|null} кэш открытой БД. */
  let dbPromise = null;
  /** @type {boolean} true, если IndexedDB недоступен или упал — работаем в память. */
  let memoryFallback = false;
  /** @type {Map<string, object>} in-memory копия черновиков для фолбэка. */
  const memoryStore = new Map();

  /** Открыть (или создать) БД. При любом сбое — переключение в память. */
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        memoryFallback = true;
        console.warn('[OW.storage] IndexedDB недоступен, работаю в памяти (черновики не переживут перезагрузку).');
        resolve(null);
        return;
      }
      let req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        memoryFallback = true;
        console.warn('[OW.storage] Не удалось открыть IndexedDB:', err);
        resolve(null);
        return;
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('byTool', 'tool', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        memoryFallback = true;
        console.warn('[OW.storage] Ошибка открытия IndexedDB:', req.error);
        resolve(null);
      };
    });
    return dbPromise;
  }

  /**
   * Выполнить транзакцию чтения/записи.
   * @param {string} mode 'readonly' | 'readwrite'.
   * @param {(store: IDBObjectStore) => IDBRequest} runFn создаёт запрос.
   * @returns {Promise<any>} результат запроса.
   */
  function tx(mode, runFn) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      if (!db) {
        reject(new Error('IDB_UNAVAILABLE'));
        return;
      }
      let req;
      try {
        req = runFn(db.transaction(STORE, mode).objectStore(STORE));
      } catch (err) {
        reject(err);
        return;
      }
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  }

  /** Синхронный путь для фолбэка: сохранить в Map. */
  function memUpsert(draft) {
    memoryStore.set(draft.id, { ...draft });
  }

  /* ---------- Публичное API: черновики ---------- */

  /**
   * Апсерт черновика.
   * @param {{ id: string, tool: string, title: string, content: *, updatedAt: number }} draft черновик.
   */
  async function saveDraft(draft) {
    const record = { ...draft, updatedAt: draft.updatedAt || Date.now() };
    try {
      await tx('readwrite', (store) => store.put(record));
    } catch (err) {
      memoryFallback = true;
      console.warn('[OW.storage] Сохранение в IndexedDB не удалось, фолбэк в память:', err);
      memUpsert(record);
    }
  }

  /**
   * Получить черновик по id. Работает даже при переполнении квоты (фолбэк в память).
   * @param {string} id идентификатор.
   * @returns {Promise<object|null>} черновик или null.
   */
  async function getDraft(id) {
    try {
      const result = await tx('readonly', (store) => store.get(id));
      if (result) return result;
    } catch (err) {
      console.warn('[OW.storage] Чтение из IndexedDB не удалось, фолбэк в память:', err);
      memoryFallback = true;
    }
    return memoryStore.get(id) || null;
  }

  /**
   * Все черновики указанного инструмента, отсортированные по updatedAt убыв.
   * @param {string} tool идентификатор инструмента ('docconst' и т.п.).
   */
  async function getDraftsByTool(tool) {
    let all = [];
    try {
      const result = await tx('readonly', (store) => store.index('byTool').getAll(tool));
      all = result || [];
    } catch (err) {
      console.warn('[OW.storage] Чтение по индексу byTool не удалось, фолбэк в память:', err);
      memoryFallback = true;
      all = Array.from(memoryStore.values()).filter((d) => d.tool === tool);
    }
    return all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  /**
   * Все черновики, отсортированные по updatedAt убыв.
   * При сбое IndexedDB — из памяти (приложение не падает).
   */
  async function listDrafts() {
    let all = [];
    try {
      const result = await tx('readonly', (store) => store.getAll());
      all = result || [];
    } catch (err) {
      console.warn('[OW.storage] listDrafts: IndexedDB недоступен, фолбэк в память:', err);
      memoryFallback = true;
      all = Array.from(memoryStore.values());
    }
    return all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  /** Удалить черновик по id. */
  async function deleteDraft(id) {
    try {
      await tx('readwrite', (store) => store.delete(id));
    } catch (err) {
      console.warn('[OW.storage] deleteDraft не удался:', err);
    }
    memoryStore.delete(id);
  }

  /** Удалить все черновики. */
  async function deleteAllDrafts() {
    try {
      await tx('readwrite', (store) => store.clear());
    } catch (err) {
      console.warn('[OW.storage] deleteAllDrafts не удался:', err);
    }
    memoryStore.clear();
  }

  /* ---------- Публичное API: настройки (localStorage) ---------- */

  /**
   * Прочитать настройку из localStorage под префиксом ow:.
   * @param {string} key ключ без префикса.
   * @param {*} [defaultValue] значение по умолчанию.
   */
  function getSetting(key, defaultValue) {
    try {
      const raw = localStorage.getItem(SETTINGS_PREFIX + key);
      return raw === null ? defaultValue : JSON.parse(raw);
    } catch (err) {
      console.warn('[OW.storage] getSetting:', err);
      return defaultValue;
    }
  }

  /**
   * Сохранить настройку (JSON-сериализация значений).
   * @param {string} key ключ без префикса.
   * @param {*} value произвольное значение.
   */
  function setSetting(key, value) {
    try {
      localStorage.setItem(SETTINGS_PREFIX + key, JSON.stringify(value));
    } catch (err) {
      console.warn('[OW.storage] setSetting:', err);
    }
  }

  /* ---------- Публичное API: автосохранение ---------- */

  /**
   * Регистрация автосохранения: раз в interval + на visibilitychange (hidden)
   * и beforeunload. Данные получаются через getDataFn() в момент сохранения.
   * @param {string} key ключ настройки/черновика для сохранения.
   * @param {Function} getDataFn поставщик данных.
   * @param {number} [intervalMs=5000] интервал.
   * @returns {{ flush: Function, stop: Function }} flush — принудительно сохранить, stop — отписаться.
   */
  function registerAutosave(key, getDataFn, intervalMs) {
    const interval = intervalMs || 5000;
    let stopped = false;

    const persist = () => {
      try {
        setSetting(key, getDataFn());
      } catch (err) {
        console.warn('[OW.storage] Автосохранение не удалось:', err);
      }
    };

    const timer = setInterval(() => {
      if (!stopped && !document.hidden) persist();
    }, interval);

    const onVisibility = () => {
      if (document.hidden && !stopped) persist();
    };
    const onUnload = () => { if (!stopped) persist(); };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onUnload);

    return {
      /** Принудительно сохранить прямо сейчас. */
      flush: persist,
      /** Остановить автосохранение и отписать обработчики. */
      stop: () => {
        if (stopped) return;
        stopped = true;
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('beforeunload', onUnload);
      },
    };
  }

  /* ---------- Публичное API: последние файлы ---------- */

  /**
   * Список последних файлов из localStorage (ow:recent).
   * @param {number} [limit=10] максимум записей.
   * @returns {Array<{ tool: string, name: string, id: string, at: number }>}
   */
  function getRecentFiles(limit) {
    const list = getSetting('recent', []);
    const max = limit || 10;
    return Array.isArray(list) ? list.slice(0, max) : [];
  }

  /**
   * Добавить файл в список последних (без дубликатов по id, обрезка до limit).
   * @param {{ tool: string, name: string, id: string }} entry запись.
   * @param {number} [limit=10] максимум записей.
   */
  function addRecentFile(entry, limit) {
    const max = limit || 10;
    const list = getRecentFiles(max).filter((item) => item.id !== entry.id);
    list.unshift({ ...entry, at: Date.now() });
    setSetting('recent', list.slice(0, max));
  }

  OW.storage = {
    saveDraft, getDraft, getDraftsByTool, listDrafts, deleteDraft, deleteAllDrafts,
    getSetting, setSetting, registerAutosave, getRecentFiles, addRecentFile,
  };
})();