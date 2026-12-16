(function (O) {
  O.editors = O.editors || {};

  O.editors.doc = {
    create: function (ctx) {
      let editorEl = null;
      let toolbarEl = null;
      let undoStack = null;
      let lastSnapshot = '';
      let pendingPushTimer = null;
      let selectionListener = null;

      // ---------- Snapshot helpers ----------

      function getHtml() {
        return editorEl ? editorEl.innerHTML : '';
      }

      function setHtml(html) {
        if (!editorEl) return;
        if (pendingPushTimer) {
          clearTimeout(pendingPushTimer);
          pendingPushTimer = null;
        }
        editorEl.innerHTML = html || '';
        lastSnapshot = editorEl.innerHTML;
      }

      function pushSnapshot() {
        const snap = getHtml();
        if (snap === lastSnapshot) return;
        undoStack.push(snap);
        lastSnapshot = snap;
      }

      function schedulePush() {
        if (pendingPushTimer) clearTimeout(pendingPushTimer);
        pendingPushTimer = setTimeout(function () {
          pendingPushTimer = null;
          pushSnapshot();
        }, 500);
      }

      function flushPendingPush() {
        if (pendingPushTimer) {
          clearTimeout(pendingPushTimer);
          pendingPushTimer = null;
          pushSnapshot();
        }
      }

      // ---------- Input ----------

      function onInput() {
        ctx.notifyChange();
        maybeConvertShortcut();
        schedulePush();
      }

      function maybeConvertShortcut() {
        const sel = window.getSelection();
        if (!sel.rangeCount || !sel.isCollapsed) return;

        const range = sel.getRangeAt(0);
        const node = range.startContainer;
        if (node.nodeType !== 3) return;

        let block = node.parentElement;
        while (block && block !== editorEl &&
               !/^(P|H1|H2|H3|H4|H5|H6|LI|BLOCKQUOTE|PRE|DIV)$/.test(block.tagName)) {
          block = block.parentElement;
        }
        if (!block || block === editorEl) return;
        if (block.tagName !== 'P') return;

        const text = block.textContent;
        const patterns = [
          { re: /^# $/,   tag: 'h1' },
          { re: /^## $/,  tag: 'h2' },
          { re: /^### $/, tag: 'h3' },
          { re: /^> $/,   tag: 'blockquote' }
        ];

        for (let i = 0; i < patterns.length; i++) {
          if (patterns[i].re.test(text)) {
            block.textContent = '';
            const r = document.createRange();
            r.setStart(block, 0);
            r.setEnd(block, 0);
            sel.removeAllRanges();
            sel.addRange(r);
            document.execCommand('formatBlock', false, '<' + patterns[i].tag + '>');
            pushSnapshot();
            ctx.notifyChange();
            updateToolbarState();
            return;
          }
        }
      }

      // ---------- Formatting ----------

      function formatBlock(tag) {
        const sel = window.getSelection();
        if (!sel.rangeCount) return;
        editorEl.focus();

        let node = sel.anchorNode;
        let current = null;
        while (node && node !== editorEl) {
          if (node.nodeType === 1 &&
              /^(H1|H2|H3|BLOCKQUOTE|PRE|P)$/.test(node.tagName)) {
            current = node.tagName.toLowerCase();
            break;
          }
          node = node.parentNode;
        }

        const target = current === tag ? 'p' : tag;
        document.execCommand('formatBlock', false, '<' + target + '>');
        pushSnapshot();
        ctx.notifyChange();
        updateToolbarState();
      }

      // ---------- Lists ----------

      function findListAncestor(node) {
        while (node && node !== editorEl) {
          if (node.nodeType === 1 && (node.tagName === 'UL' || node.tagName === 'OL')) {
            return node;
          }
          node = node.parentNode;
        }
        return null;
      }

      function toggleList(type) {
        const sel = window.getSelection();
        if (!sel.rangeCount) return;
        editorEl.focus();

        const targetTag = type === 'ul' ? 'UL' : 'OL';
        const targetCmd = type === 'ul' ? 'insertUnorderedList' : 'insertOrderedList';

        const list = findListAncestor(sel.anchorNode);

        if (list && list.tagName === targetTag) {
          // Активная кнопка → снимаем список
          document.execCommand(targetCmd);
        } else if (list) {
          // Другой тип списка → конвертируем DOM-заменой
          const newList = document.createElement(targetTag.toLowerCase());
          while (list.firstChild) newList.appendChild(list.firstChild);
          list.parentNode.replaceChild(newList, list);
        } else {
          // Нет списка → создаём
          document.execCommand(targetCmd);
        }

        pushSnapshot();
        ctx.notifyChange();
        updateToolbarState();
      }

      // ---------- Toolbar state ----------

      function updateToolbarState() {
        if (!editorEl || !toolbarEl) return;
        const sel = window.getSelection();
        if (!sel.rangeCount) return;

        let node = sel.anchorNode;
        const tags = {};
        while (node && node !== editorEl) {
          if (node.nodeType === 1) tags[node.tagName] = true;
          node = node.parentNode;
        }

        O.dom.qsa('.doc-tb-btn', toolbarEl).forEach(function (btn) {
          const cmd = btn.getAttribute('data-cmd');
          const active =
            (cmd === 'ul'    && tags.UL) ||
            (cmd === 'ol'    && tags.OL) ||
            (cmd === 'h1'    && tags.H1) ||
            (cmd === 'h2'    && tags.H2) ||
            (cmd === 'h3'    && tags.H3) ||
            (cmd === 'quote' && tags.BLOCKQUOTE);
          btn.classList.toggle('active', !!active);
        });
      }

      // ---------- Images ----------

      function insertImage(imgData) {
        editorEl.focus();

        const wrapper = document.createElement('div');
        wrapper.className = 'doc-image-wrapper';
        wrapper.contentEditable = 'false';

        const img = document.createElement('img');
        img.className = 'doc-image';
        img.src = O.media.base64ToDataURL(imgData.mime, imgData.data);
        img.alt = '';
        wrapper.appendChild(img);

        const sel = window.getSelection();
        if (sel.rangeCount) {
          const range = sel.getRangeAt(0);
          range.deleteContents();
          range.insertNode(wrapper);

          const p = document.createElement('p');
          p.innerHTML = '<br>';
          if (wrapper.parentNode) {
            wrapper.parentNode.insertBefore(p, wrapper.nextSibling);
          }

          const newRange = document.createRange();
          newRange.setStart(p, 0);
          newRange.setEnd(p, 0);
          sel.removeAllRanges();
          sel.addRange(newRange);
        } else {
          editorEl.appendChild(wrapper);
          const p = document.createElement('p');
          p.innerHTML = '<br>';
          editorEl.appendChild(p);
        }

        pushSnapshot();
        ctx.notifyChange();
        updateToolbarState();
      }

      function handleImageFiles(files) {
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (!f.type || f.type.indexOf('image/') !== 0) continue;
          O.media.readImage(f, 5 * 1024 * 1024).then(function (imgData) {
            insertImage(imgData);
          }).catch(function (err) {
            console.warn('Image rejected:', err.message);
            O.ui.toast('Не удалось вставить изображение (' + err.message + ')', 'error');
          });
        }
      }

      // ---------- Paste / Drop ----------

      function onPaste(e) {
        const cd = e.clipboardData || window.clipboardData;
        if (!cd || !cd.items) return;

        const images = [];
        for (let i = 0; i < cd.items.length; i++) {
          if (cd.items[i].type.indexOf('image/') === 0) {
            const file = cd.items[i].getAsFile();
            if (file) images.push(file);
          }
        }
        if (images.length > 0) {
          e.preventDefault();
          handleImageFiles(images);
        }
      }

      function onDrop(e) {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (!files || files.length === 0) return;

        const images = Array.from(files).filter(function (f) {
          return f.type && f.type.indexOf('image/') === 0;
        });
        if (images.length === 0) return;

        e.preventDefault();

        let range = null;
        if (document.caretRangeFromPoint) {
          range = document.caretRangeFromPoint(e.clientX, e.clientY);
        } else if (document.caretPositionFromPoint) {
          const pos = document.caretPositionFromPoint(e.clientX, e.clientY);
          if (pos) {
            range = document.createRange();
            range.setStart(pos.offsetNode, pos.offset);
            range.collapse(true);
          }
        }
        if (range) {
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }

        handleImageFiles(images);
      }

      function onDragOver(e) { e.preventDefault(); }

      // ---------- Toolbar ----------

      function buildToolbar() {
        const tb = O.dom.el('div', { className: 'doc-toolbar' });

        const buttons = [
          { cmd: 'h1',    label: 'H1',            title: 'Заголовок 1' },
          { cmd: 'h2',    label: 'H2',            title: 'Заголовок 2' },
          { cmd: 'h3',    label: 'H3',            title: 'Заголовок 3' },
          { sep: true },
          { cmd: 'ul',    label: '• Список',      title: 'Маркированный список' },
          { cmd: 'ol',    label: '1. Список',     title: 'Нумерованный список' },
          { cmd: 'quote', label: '“ Цитата',      title: 'Цитата' },
          { sep: true },
          { cmd: 'image', label: '🖼 Картинка',    title: 'Вставить изображение' }
        ];

        buttons.forEach(function (b) {
          if (b.sep) {
            tb.appendChild(O.dom.el('span', { className: 'doc-tb-sep' }));
            return;
          }
          const btn = O.dom.el('button', {
            type: 'button',
            className: 'doc-tb-btn',
            'data-cmd': b.cmd,
            innerHTML: b.label,
            title: b.title
          });
          btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
          btn.addEventListener('click', function () { handleToolbarClick(b.cmd); });
          tb.appendChild(btn);
        });

        toolbarEl = tb;
        return tb;
      }

      function handleToolbarClick(cmd) {
        switch (cmd) {
          case 'h1': case 'h2': case 'h3': formatBlock(cmd); break;
          case 'quote':                    formatBlock('blockquote'); break;
          case 'ul': case 'ol':            toggleList(cmd); break;
          case 'image':                    pickImage(); break;
        }
      }

      function pickImage() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = true;
        input.onchange = function () {
          if (input.files && input.files.length > 0) {
            handleImageFiles(Array.from(input.files));
          }
        };
        input.click();
      }

      // ---------- Public API ----------

      return {
        render: function (parent, content) {
          undoStack = new O.UndoStack(100);

          const initialHtml = (content && content.html) || '';

          const wrap = O.dom.el('div', { className: 'doc-editor' });
          const toolbar = buildToolbar();
          const scroll = O.dom.el('div', { className: 'doc-scroll' });
          const paper = O.dom.el('div', { className: 'doc-paper' });

          editorEl = O.dom.el('div', {
            className: 'doc-content',
            contenteditable: 'true',
            spellcheck: 'false'
          });
          editorEl.innerHTML = initialHtml;

          lastSnapshot = editorEl.innerHTML;
          undoStack.push(lastSnapshot);

          paper.appendChild(editorEl);
          scroll.appendChild(paper);
          wrap.appendChild(toolbar);
          wrap.appendChild(scroll);
          parent.appendChild(wrap);

          editorEl.addEventListener('input', onInput);
          editorEl.addEventListener('paste', onPaste);
          editorEl.addEventListener('drop', onDrop);
          editorEl.addEventListener('dragover', onDragOver);

          selectionListener = function () {
            if (document.activeElement !== editorEl) return;
            updateToolbarState();
          };
          document.addEventListener('selectionchange', selectionListener);
        },

        getContent: function () {
          return { html: getHtml() };
        },

        undo: function () {
          flushPendingPush();
          const prev = undoStack.undo();
          if (prev !== null) {
            setHtml(prev);
            ctx.notifyChange();
            updateToolbarState();
            return true;
          }
          return false;
        },

        redo: function () {
          const next = undoStack.redo();
          if (next !== null) {
            setHtml(next);
            ctx.notifyChange();
            updateToolbarState();
            return true;
          }
          return false;
        },

        destroy: function () {
          if (selectionListener) {
            document.removeEventListener('selectionchange', selectionListener);
            selectionListener = null;
          }
          editorEl = null;
          toolbarEl = null;
          undoStack = null;
          if (pendingPushTimer) {
            clearTimeout(pendingPushTimer);
            pendingPushTimer = null;
          }
        }
      };
    }
  };
})(window.Officework = window.Officework || {});