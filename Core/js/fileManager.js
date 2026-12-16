(function (O) {
  const dom = O.dom;

  const fm = {
    /* ---------- Files ---------- */

    listFiles: function (type, opts) {
      opts = opts || {};
      return O.db.getAllByIndex('files', 'type', type).then(function (files) {
        if (opts.folderId !== undefined) {
          if (opts.folderId === null) {
            files = files.filter(function (f) { return !f.folderId; });
          } else {
            files = files.filter(function (f) { return f.folderId === opts.folderId; });
          }
        }
        if (opts.tag) {
          files = files.filter(function (f) {
            return f.tags && f.tags.indexOf(opts.tag) !== -1;
          });
        }
        return files;
      });
    },

    getFile: function (id) {
      return O.db.get('files', id);
    },

    createFile: function (data) {
      const now = Date.now();
      const file = {
        id: dom.uid('f'),
        type: data.type,
        name: data.name || 'Без названия',
        folderId: data.folderId || null,
        tags: data.tags || [],
        content: data.content || {},
        createdAt: now,
        updatedAt: now,
        size: data.size || 0
      };
      return O.db.put('files', file).then(function () { return file; });
    },

    updateFile: function (id, patch) {
      return O.db.get('files', id).then(function (file) {
        if (!file) throw new Error('File not found: ' + id);
        Object.assign(file, patch);
        file.updatedAt = Date.now();
        return O.db.put('files', file).then(function () { return file; });
      });
    },

    deleteFile: function (id) {
      return O.db.delete('files', id);
    },

    duplicateFile: function (id) {
      return O.db.get('files', id).then(function (file) {
        if (!file) throw new Error('File not found: ' + id);
        return fm.uniqueName(file.name, file.type).then(function (name) {
          const now = Date.now();
          const copy = {
            id: dom.uid('f'),
            type: file.type,
            name: name,
            folderId: file.folderId,
            tags: file.tags ? file.tags.slice() : [],
            content: JSON.parse(JSON.stringify(file.content || {})),
            createdAt: now,
            updatedAt: now,
            size: file.size || 0
          };
          return O.db.put('files', copy).then(function () { return copy; });
        });
      });
    },

    moveFile: function (id, folderId) {
      return fm.updateFile(id, { folderId: folderId || null });
    },

    /* ---------- Folders ---------- */

    listFolders: function () {
      return O.db.getAll('folders').then(function (folders) {
        folders.sort(function (a, b) {
          return (a.name || '').localeCompare(b.name || '', undefined, { numeric: true });
        });
        return folders;
      });
    },

    createFolder: function (name) {
      const now = Date.now();
      const folder = { id: dom.uid('d'), name: name, createdAt: now, updatedAt: now };
      return O.db.put('folders', folder).then(function () { return folder; });
    },

    renameFolder: function (id, name) {
      return O.db.get('folders', id).then(function (folder) {
        if (!folder) throw new Error('Folder not found: ' + id);
        folder.name = name;
        folder.updatedAt = Date.now();
        return O.db.put('folders', folder).then(function () { return folder; });
      });
    },

    deleteFolder: function (id) {
      return O.db.delete('folders', id).then(function () {
        // Освобождаем файлы, лежавшие в этой папке
        return O.db.getAll('files').then(function (files) {
          const affected = files.filter(function (f) { return f.folderId === id; });
          return Promise.all(affected.map(function (f) {
            f.folderId = null;
            return O.db.put('files', f);
          }));
        });
      });
    },

    /* ---------- Tags (вычисляются из файлов) ---------- */

    listTags: function (type) {
      return fm.listFiles(type).then(function (files) {
        const map = {};
        files.forEach(function (f) {
          (f.tags || []).forEach(function (t) {
            map[t] = (map[t] || 0) + 1;
          });
        });
        return Object.keys(map).sort().map(function (name) {
          return { name: name, count: map[name] };
        });
      });
    },

    /* ---------- Helpers ---------- */

    uniqueName: function (name, type, excludeId) {
      return fm.listFiles(type).then(function (files) {
        const names = {};
        files.forEach(function (f) {
          if (f.id !== excludeId) names[f.name] = true;
        });
        if (!names[name]) return name;
        let i = 2;
        let candidate;
        do {
          candidate = name + ' (' + i + ')';
          i++;
        } while (names[candidate]);
        return candidate;
      });
    }
  };

  O.fm = fm;
})(window.Officework = window.Officework || {});