(function (O) {
  const dom = O.dom;
  const t = function (k, p) { return O.i18n.t(k, p); };

  let config = null;
  let state = null;
  let editorSaveTimer = null;
  let editorDirty = false;
  let hotkeysInitialized = false;

  function freshState() {
    return {
      files: [],
      folders: [],
      tags: [],
      folderId: 'all',        // 'all' | null | id папки
      tag: null,
      search: '',
      searchMode: 'name',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
      currentFile: null,
      editorInstance: null
    };
  }

  // ---------- Boot ----------

  function init(cfg) {
    config = cfg;
    state = freshState();

    // Подставляем иконки в статичную разметку
    dom.qsa('[data-icon]').forEach(function (el) {
      el.innerHTML = O.icons[el.getAttribute('data-icon')] || '';
    });

    O.theme.init();
    O.i18n.apply();

    if (!hotkeysInitialized) {
      O.hotkeys.init();
      registerHotkeys();
      hotkeysInitialized = true;
    }

    O.router.init();
    O.router.onChange(handleRoute);

    bindStaticUI();

    // Стартовый маршрут
    handleRoute(O.router.parse());
  }

  function registerHotkeys() {
    O.hotkeys.register('ctrl+z', function () {
      if (state.editorInstance && state.editorInstance.undo) {
        state.editorInstance.undo();
        return true;
      }
      return false;
    });
    O.hotkeys.register('ctrl+y', function () {
      if (state.editorInstance && state.editorInstance.redo) {
        state.editorInstance.redo();
        return true;
      }
      return false;
    });
    O.hotkeys.register('escape', function () {
      if (state.currentFile) {
        O.router.navigate('/');
        return true;
      }
      return false;
    });
  }

  function bindStaticUI() {
    const btnImport = document.getElementById('btn-import');
    const btnExport = document.getElementById('btn-export');
    const btnNewFile = document.getElementById('btn-new-file');
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    const searchMode = document.getElementById('search-mode');
    const sortBy = document.getElementById('sort-by');
    const sortOrder = document.getElementById('sort-order');
    const editorName = document.getElementById('editor-name-input');
    const editorBack = document.getElementById('btn-editor-back');

    // Кнопки в шапке — иконки + обработчики
    if (btnImport) {
      const iconSpan = btnImport.querySelector('.btn-icon');
      if (iconSpan) iconSpan.innerHTML = O.icons.upload;
      btnImport.addEventListener('click', handleImport);
    }
    if (btnExport) {
      const iconSpan = btnExport.querySelector('.btn-icon');
      if (iconSpan) iconSpan.innerHTML = O.icons.download;
      btnExport.addEventListener('click', handleExport);
    }

    btnNewFile.addEventListener('click', handleNewFile);

    searchInput.addEventListener('input', dom.debounce(function () {
      state.search = searchInput.value;
      renderTiles();
    }, 150));

    searchClear.addEventListener('click', function () {
      searchInput.value = '';
      state.search = '';
      renderTiles();
    });

    searchMode.addEventListener('change', function () {
      state.searchMode = searchMode.value;
      renderTiles();
    });

    sortBy.addEventListener('change', function () {
      state.sortBy = sortBy.value;
      renderTiles();
    });

    // Кнопка порядка — иконка + переключение
    sortOrder.innerHTML = O.icons.sortDesc;
    sortOrder.addEventListener('click', function () {
      state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
      sortOrder.innerHTML = state.sortOrder === 'asc' ? O.icons.sortAsc : O.icons.sortDesc;
      renderTiles();
    });

    editorName.addEventListener('input', dom.debounce(function () {
      if (!state.currentFile) return;
      const v = editorName.value.trim() || t('editor.untitled');
      state.currentFile.name = v;
      scheduleSave();
    }, 400));

    editorBack.addEventListener('click', function () {
      O.router.navigate('/');
    });
  }

  // ---------- Routing ----------

  function handleRoute(parts) {
    if (parts[0] === 'file' && parts[1]) {
      openEditor(parts[1]);
    } else {
      showList();
    }
  }

  function showList() {
    if (state.currentFile) {
      flushEditorSave().then(function () {
        destroyEditor();
        state.currentFile = null;
        document.getElementById('editor-view').hidden = true;
        document.getElementById('list-view').hidden = false;
        loadAll().then(function () {
          renderSidebar();
          renderTiles();
        });
      });
    } else {
      document.getElementById('editor-view').hidden = true;
      document.getElementById('list-view').hidden = false;
      loadAll().then(function () {
        renderSidebar();
        renderTiles();
      });
    }
  }

  // ---------- Data ----------

  function loadAll() {
    return Promise.all([
      O.fm.listFiles(config.type),
      O.fm.listFolders(),
      O.fm.listTags(config.type)
    ]).then(function (r) {
      state.files = r[0];
      state.folders = r[1];
      state.tags = r[2];
    });
  }

  // ---------- Sidebar ----------

  function renderSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.innerHTML = '';

    // "Все файлы"
    sidebar.appendChild(dom.el('button', {
      className: 'sidebar-item' + (state.folderId === 'all' && !state.tag ? ' active' : ''),
      onclick: function () {
        state.folderId = 'all'; state.tag = null;
        renderSidebar(); renderTiles();
      }
    }, [
      dom.el('span', {
        className: 'sidebar-item-label',
        innerHTML: O.icons.file + '<span>' + escapeHtml(t('sidebar.all')) + '</span>'
      }),
      dom.el('span', { className: 'sidebar-item-count', textContent: String(state.files.length) })
    ]));

    // Папки
    const foldersSection = dom.el('div', { className: 'sidebar-section' });
    foldersSection.appendChild(dom.el('div', { className: 'sidebar-section-header' }, [
      dom.el('span', { textContent: t('sidebar.folders') }),
      dom.el('button', {
        className: 'icon-btn',
        innerHTML: O.icons.plus,
        title: t('sidebar.newFolder'),
        onclick: handleNewFolder
      })
    ]));

    const orphanCount = state.files.filter(function (f) { return !f.folderId; }).length;
    foldersSection.appendChild(dom.el('button', {
      className: 'sidebar-item' + (state.folderId === null && !state.tag ? ' active' : ''),
      onclick: function () {
        state.folderId = null; state.tag = null;
        renderSidebar(); renderTiles();
      }
    }, [
      dom.el('span', {
        className: 'sidebar-item-label',
        innerHTML: O.icons.folder + '<span>' + escapeHtml(t('sidebar.noFolder')) + '</span>'
      }),
      dom.el('span', { className: 'sidebar-item-count', textContent: String(orphanCount) })
    ]));

    state.folders.forEach(function (folder) {
      const count = state.files.filter(function (f) { return f.folderId === folder.id; }).length;
      const item = dom.el('button', {
        className: 'sidebar-item' + (state.folderId === folder.id ? ' active' : ''),
        onclick: function (e) {
          if (e.target.closest('.sidebar-item-actions')) return;
          state.folderId = folder.id; state.tag = null;
          renderSidebar(); renderTiles();
        }
      }, [
        dom.el('span', {
          className: 'sidebar-item-label',
          innerHTML: O.icons.folder + '<span>' + escapeHtml(folder.name) + '</span>'
        }),
        dom.el('span', { className: 'sidebar-item-count', textContent: String(count) })
      ]);

      item.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        showFolderContextMenu(e.clientX, e.clientY, folder);
      });

      foldersSection.appendChild(item);
    });

    sidebar.appendChild(foldersSection);

    // Теги
    if (state.tags.length > 0) {
      const tagsSection = dom.el('div', { className: 'sidebar-section' });
      tagsSection.appendChild(dom.el('div', { className: 'sidebar-section-header' }, [
        dom.el('span', { textContent: t('sidebar.tags') })
      ]));

      state.tags.forEach(function (tag) {
        tagsSection.appendChild(dom.el('button', {
          className: 'sidebar-item' + (state.tag === tag.name ? ' active' : ''),
          onclick: function () {
            state.tag = state.tag === tag.name ? null : tag.name;
            renderSidebar(); renderTiles();
          }
        }, [
          dom.el('span', {
            className: 'sidebar-item-label',
            innerHTML: O.icons.tag + '<span>#' + escapeHtml(tag.name) + '</span>'
          }),
          dom.el('span', { className: 'sidebar-item-count', textContent: String(tag.count) })
        ]));
      });

      sidebar.appendChild(tagsSection);
    }
  }

  // ---------- Tiles ----------

  function renderTiles() {
    const grid = document.getElementById('tiles-grid');
    let files = state.files.slice();

    if (state.folderId !== 'all') {
      if (state.folderId === null) {
        files = files.filter(function (f) { return !f.folderId; });
      } else {
        files = files.filter(function (f) { return f.folderId === state.folderId; });
      }
    }

    if (state.tag) {
      files = files.filter(function (f) { return f.tags && f.tags.indexOf(state.tag) !== -1; });
    }

    files = O.search.filter(files, state.search, state.searchMode, config.format);
    files = O.search.sort(files, state.sortBy, state.sortOrder);

    grid.innerHTML = '';

    if (files.length === 0) {
      grid.appendChild(dom.el('div', { className: 'empty-state' }, [
        dom.el('div', {
          className: 'empty-state-title',
          textContent: state.search ? t('empty.noResults') : t('empty.title')
        }),
        dom.el('div', {
          textContent: state.search ? t('empty.noResultsHint') : t('empty.hint')
        })
      ]));
      return;
    }

    files.forEach(function (file) {
      grid.appendChild(renderTile(file));
    });
  }

  function renderTile(file) {
    const tile = dom.el('div', { className: 'tile', 'data-id': file.id });

    tile.appendChild(dom.el('div', {
      className: 'tile-icon',
      innerHTML: O.icons[config.type],
      style: {
        background: 'var(--icon-' + config.type + '-bg)',
        color: 'var(--icon-' + config.type + ')'
      }
    }));

    tile.appendChild(dom.el('div', { className: 'tile-name', textContent: file.name, title: file.name }));

    const meta = dom.el('div', { className: 'tile-meta' });
    meta.appendChild(dom.el('span', { textContent: formatDate(file.updatedAt) }));
    if (file.size) meta.appendChild(dom.el('span', { textContent: formatSize(file.size) }));
    tile.appendChild(meta);

    if (file.tags && file.tags.length > 0) {
      const tags = dom.el('div', { className: 'tile-tags' });
      file.tags.forEach(function (tg) {
        tags.appendChild(dom.el('span', { className: 'tile-tag', textContent: '#' + tg }));
      });
      tile.appendChild(tags);
    }

    tile.addEventListener('click', function () {
      O.router.navigate('/file/' + file.id);
    });

    tile.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      showFileContextMenu(e.clientX, e.clientY, file);
    });

    return tile;
  }

  // ---------- File ops ----------

  function handleNewFile() {
    const content = config.format.createEmpty ? config.format.createEmpty() : {};
    const folderId = (typeof state.folderId === 'string' && state.folderId !== 'all') ? state.folderId : null;

    O.fm.createFile({
      type: config.type,
      name: t('editor.newFile'),
      folderId: folderId,
      content: content
    }).then(function (file) {
      return loadAll().then(function () {
        renderSidebar();
        renderTiles();
        O.router.navigate('/file/' + file.id);
      });
    });
  }

  function handleNewFolder() {
    O.ui.prompt({
      title: t('sidebar.newFolder'),
      label: t('sidebar.folderName'),
      placeholder: t('sidebar.folderPlaceholder')
    }).then(function (name) {
      if (!name) return;
      return O.fm.createFolder(name).then(loadAll).then(function () {
        renderSidebar();
        renderTiles();
      });
    });
  }

  function showFileContextMenu(x, y, file) {
    O.ui.contextMenu(x, y, [
      { label: t('action.open'), onClick: function () { O.router.navigate('/file/' + file.id); } },
      { label: t('action.rename'), onClick: function () { renameFile(file); } },
      { label: t('action.duplicate'), onClick: function () { duplicateFile(file); } },
      { label: t('action.move'), onClick: function () { moveFile(file); } },
      { label: t('action.export'), onClick: function () { exportFile(file); } },
      { separator: true },
      { label: t('action.delete'), danger: true, onClick: function () { deleteFile(file); } }
    ]);
  }

  function showFolderContextMenu(x, y, folder) {
    O.ui.contextMenu(x, y, [
      { label: t('action.rename'), onClick: function () {
        O.ui.prompt({ title: t('sidebar.renameFolder'), value: folder.name }).then(function (name) {
          if (!name || name === folder.name) return;
          O.fm.renameFolder(folder.id, name).then(loadAll).then(function () {
            renderSidebar();
          });
        });
      } },
      { separator: true },
      { label: t('action.delete'), danger: true, onClick: function () {
        O.ui.confirm({
          title: t('sidebar.deleteFolderTitle'),
          message: t('sidebar.deleteFolderMessage'),
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          O.fm.deleteFolder(folder.id).then(loadAll).then(function () {
            if (state.folderId === folder.id) state.folderId = 'all';
            renderSidebar();
            renderTiles();
          });
        });
      } }
    ]);
  }

  function renameFile(file) {
    O.ui.prompt({ title: t('action.rename'), value: file.name }).then(function (name) {
      if (!name || name === file.name) return;
      return O.fm.uniqueName(name, config.type, file.id).then(function (uniqueName) {
        return O.fm.updateFile(file.id, { name: uniqueName });
      }).then(loadAll).then(function () {
        renderTiles();
      });
    });
  }

  function duplicateFile(file) {
    O.fm.duplicateFile(file.id).then(loadAll).then(function () {
      renderSidebar();
      renderTiles();
      O.ui.toast(t('toast.duplicated'), 'success');
    });
  }

  function moveFile(file) {
    const select = dom.el('select', { className: 'input' });
    select.appendChild(dom.el('option', { value: '', textContent: t('file.moveNoFolder') }));
    state.folders.forEach(function (folder) {
      const opt = dom.el('option', { value: folder.id, textContent: folder.name });
      if (file.folderId === folder.id) opt.selected = true;
      select.appendChild(opt);
    });

    const content = dom.el('div', {}, [
      dom.el('label', { className: 'input-label', textContent: t('file.moveLabel') }),
      select,
      dom.el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '20px' } }, [
        dom.el('button', { className: 'btn btn-secondary', textContent: t('action.cancel'), onclick: function () { modal.close(); } }),
        dom.el('button', { className: 'btn btn-primary', textContent: t('action.move'), onclick: function () {
          O.fm.moveFile(file.id, select.value || null).then(loadAll).then(function () {
            modal.close();
            renderSidebar();
            renderTiles();
          });
        } })
      ])
    ]);

    const modal = O.ui.modal({ title: t('file.moveTitle'), content: content });
  }

  function deleteFile(file) {
    O.ui.confirm({
      title: t('file.deleteTitle'),
      message: t('file.deleteMessage', { name: file.name }),
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      return O.fm.deleteFile(file.id).then(loadAll).then(function () {
        renderSidebar();
        renderTiles();
        O.ui.toast(t('toast.deleted'), 'success');
      });
    });
  }

  // ---------- Editor ----------

  function openEditor(fileId) {
    if (state.currentFile) {
      flushEditorSave().then(loadAndShow);
    } else {
      loadAndShow();
    }

    function loadAndShow() {
      O.fm.getFile(fileId).then(function (file) {
        if (!file) {
          O.ui.toast(t('toast.notFound'), 'error');
          O.router.navigate('/');
          return;
        }
        state.currentFile = file;
        showEditor();
      });
    }
  }

  function showEditor() {
    document.getElementById('list-view').hidden = true;
    document.getElementById('editor-view').hidden = false;
    document.getElementById('editor-name-input').value = state.currentFile.name;

    destroyEditor();

    const container = document.getElementById('editor-container');
    container.innerHTML = '';

    state.editorInstance = config.editor.create({
      notifyChange: function () {
        editorDirty = true;
        setSaveStatus('saving');
        scheduleSave();
      },
      getFile: function () { return state.currentFile; }
    });

    state.editorInstance.render(container, state.currentFile.content || {});
    editorDirty = false;
    setSaveStatus('saved');
  }

  function destroyEditor() {
    if (state.editorInstance && state.editorInstance.destroy) {
      try { state.editorInstance.destroy(); } catch (e) {}
    }
    state.editorInstance = null;
  }

  function scheduleSave() {
    if (editorSaveTimer) clearTimeout(editorSaveTimer);
    editorSaveTimer = setTimeout(function () { flushEditorSave(); }, 500);
  }

  function flushEditorSave() {
    if (!editorDirty || !state.currentFile || !state.editorInstance) {
      return Promise.resolve();
    }
    if (editorSaveTimer) { clearTimeout(editorSaveTimer); editorSaveTimer = null; }

    const content = state.editorInstance.getContent();
    const file = state.currentFile;
    file.content = content;
    file.size = JSON.stringify(content).length;

    return O.fm.updateFile(file.id, {
      content: content,
      size: file.size,
      name: file.name
    }).then(function (updated) {
      state.currentFile = updated;
      editorDirty = false;
      setSaveStatus('saved');
    }).catch(function (e) {
      console.error(e);
      setSaveStatus('error');
    });
  }

  function setSaveStatus(status) {
    const el = document.getElementById('editor-save-status');
    if (!el) return;
    el.className = 'editor-save-status ' + status;
    if (status === 'saving') el.textContent = t('editor.saving');
    else if (status === 'saved') el.textContent = t('editor.saved');
    else el.textContent = t('editor.error');
  }

  // ---------- Import / Export ----------

  function handleImport() {
    O.ie.pickFile(config.format.ext).then(function (file) {
      if (!file) return;
      return O.ie.importFile(file, config.format).then(function (data) {
        return O.fm.uniqueName(data.name, config.type).then(function (uniqueName) {
          return O.fm.createFile({
            type: config.type,
            name: uniqueName,
            content: data.content
          });
        });
      }).then(function (newFile) {
        return loadAll().then(function () {
          renderSidebar();
          renderTiles();
          O.ui.toast(t('toast.imported'), 'success');
          O.router.navigate('/file/' + newFile.id);
        });
      });
    }).catch(function (e) {
      const msg = e.message === 'wrong-format' ? t('toast.wrongFormat') :
                  e.message === 'unsupported-version' ? t('toast.unsupportedVersion') :
                  t('toast.importError');
      O.ui.toast(msg, 'error');
    });
  }

  function handleExport() {
    if (!state.currentFile) {
      O.ui.toast(t('toast.openForExport'), 'error');
      return;
    }
    flushEditorSave().then(function () {
      exportFile(state.currentFile);
    });
  }

  function exportFile(file) {
    O.ie.exportFile(file, config.format);
  }

  // ---------- Helpers ----------

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function formatDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' Б';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' КБ';
    return (bytes / 1024 / 1024).toFixed(1) + ' МБ';
  }

  // ---------- Public ----------

  O.ToolShell = { init: init };
})(window.Officework = window.Officework || {});