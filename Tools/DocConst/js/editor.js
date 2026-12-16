(function (O) {
  O.editors = O.editors || {};

  O.editors.doc = {
    create: function (ctx) {
      let container = null;
      let textarea = null;
      let undoStack = null;

      function getText() {
        return textarea ? textarea.value : '';
      }

      function setText(v) {
        if (textarea) textarea.value = v;
      }

      function pushUndo() {
        undoStack.push({ text: getText() });
      }

      return {
        render: function (parent, content) {
          container = parent;
          undoStack = new O.UndoStack(100);
          undoStack.push({ text: (content && content.text) || '' });

          textarea = O.dom.el('textarea', {
            className: 'stub-editor-textarea',
            spellcheck: 'false'
          });
          textarea.value = (content && content.text) || '';

          container.appendChild(textarea);

          const onInput = O.dom.debounce(function () {
            pushUndo();
            ctx.notifyChange();
          }, 300);
          textarea.addEventListener('input', onInput);
        },

        getContent: function () {
          return { text: getText() };
        },

        undo: function () {
          const prev = undoStack.undo();
          if (prev) {
            setText(prev.text);
            ctx.notifyChange();
            return true;
          }
          return false;
        },

        redo: function () {
          const next = undoStack.redo();
          if (next) {
            setText(next.text);
            ctx.notifyChange();
            return true;
          }
          return false;
        },

        destroy: function () {
          container = null;
          textarea = null;
          undoStack = null;
        }
      };
    }
  };
})(window.Officework = window.Officework || {});