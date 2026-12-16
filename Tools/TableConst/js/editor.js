(function (O) {
  O.editors = O.editors || {};

  O.editors.table = {
    create: function (ctx) {
      let container = null;
      let textarea = null;
      let undoStack = null;

      return {
        render: function (parent, content) {
          container = parent;
          undoStack = new O.UndoStack(100);
          undoStack.push({ raw: JSON.stringify(content || {}, null, 2) });

          textarea = O.dom.el('textarea', { className: 'stub-editor-textarea', spellcheck: 'false' });
          textarea.value = JSON.stringify(content || {}, null, 2);
          container.appendChild(textarea);

          textarea.addEventListener('input', O.dom.debounce(function () {
            try {
              const parsed = JSON.parse(textarea.value);
              undoStack.push({ raw: textarea.value });
              ctx.notifyChange();
            } catch (e) {
              // невалидный JSON — не сохраняем
            }
          }, 300));
        },
        getContent: function () {
          try { return JSON.parse(textarea.value); }
          catch (e) { return ctx.getFile().content || {}; }
        },
        undo: function () {
          const prev = undoStack.undo();
          if (prev) { textarea.value = prev.raw; ctx.notifyChange(); return true; }
          return false;
        },
        redo: function () {
          const next = undoStack.redo();
          if (next) { textarea.value = next.raw; ctx.notifyChange(); return true; }
          return false;
        },
        destroy: function () { container = null; textarea = null; undoStack = null; }
      };
    }
  };
})(window.Officework = window.Officework || {});