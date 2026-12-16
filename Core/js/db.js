(function (O) {
  const DB_NAME = 'officework';
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = function (e) {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('files')) {
          const files = db.createObjectStore('files', { keyPath: 'id' });
          files.createIndex('type', 'type', { unique: false });
          files.createIndex('folderId', 'folderId', { unique: false });
          files.createIndex('updatedAt', 'updatedAt', { unique: false });
          files.createIndex('name', 'name', { unique: false });
          files.createIndex('tags', 'tags', { multiEntry: true, unique: false });
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
      };

      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  function run(store, mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(store, mode);
        const s = tx.objectStore(store);
        let req;
        try {
          req = fn(s);
        } catch (e) {
          return reject(e);
        }
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  O.db = {
    open: open,
    get: function (store, id) {
      return run(store, 'readonly', function (s) { return s.get(id); });
    },
    getAll: function (store) {
      return run(store, 'readonly', function (s) { return s.getAll(); });
    },
    getAllByIndex: function (store, indexName, query) {
      return run(store, 'readonly', function (s) {
        return s.index(indexName).getAll(query);
      });
    },
    put: function (store, value) {
      return run(store, 'readwrite', function (s) { return s.put(value); });
    },
    delete: function (store, id) {
      return run(store, 'readwrite', function (s) { return s.delete(id); });
    },
    clear: function (store) {
      return run(store, 'readwrite', function (s) { return s.clear(); });
    }
  };
})(window.Officework = window.Officework || {});