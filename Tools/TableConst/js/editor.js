(function (O) {
  O.editors = O.editors || {};

  function makeColumn(width) {
    return { id: O.dom.uid('c'), width: width || 120 };
  }
  function makeRow() {
    return { id: O.dom.uid('r'), cells: {} };
  }
  function colName(index) {
    let name = '';
    let n = index;
    while (n >= 0) {
      name = String.fromCharCode(65 + (n % 26)) + name;
      n = Math.floor(n / 26) - 1;
    }
    return name;
  }

  O.editors.table = {
    create: function (ctx) {
      let editorEl = null;
      let tableEl = null;
      let undoStack = null;
      let lastSnapshot = '';
      let pendingPushTimer = null;

      let data = null;
      let selection = null;   // { r1, c1, r2, c2 }
      let activeCell = null;  // { r, c }

      let dragging = false;
      let dragAnchor = null;
      let dragStarted = false;

      // ---------- Snapshots ----------

      function getSnapshot() { return JSON.stringify(data); }

      function pushSnapshot() {
        const snap = getSnapshot();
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

      // ---------- Render ----------

      function cellAt(r, c) {
        return tableEl.querySelector(
          '.cell[data-row-idx="' + r + '"][data-col-idx="' + c + '"]'
        );
      }

      function applySelectionStyles() {
        if (!tableEl) return;

        // Снимаем все выделения
        tableEl.querySelectorAll('.cell.selected, th.selected')
          .forEach(function (el) { el.classList.remove('selected'); });

        if (!selection) return;

        for (let r = selection.r1; r <= selection.r2; r++) {
          for (let c = selection.c1; c <= selection.c2; c++) {
            const td = cellAt(r, c);
            if (td) td.classList.add('selected');
          }
        }

        // Подсветка заголовков, если выделены целые строки/столбцы
        if (selection.c1 === 0 && selection.c2 === data.columns.length - 1) {
          for (let r = selection.r1; r <= selection.r2; r++) {
            const th = tableEl.querySelector('.row-header[data-row-idx="' + r + '"]');
            if (th) th.classList.add('selected');
          }
        }
        if (selection.r1 === 0 && selection.r2 === data.rows.length - 1) {
          for (let c = selection.c1; c <= selection.c2; c++) {
            const th = tableEl.querySelector('.col-header[data-col-idx="' + c + '"]');
            if (th) th.classList.add('selected');
          }
        }
      }

      function renderTable() {
        if (!editorEl) return;

        // Сохраняем позицию скролла
        const scrollEl = editorEl.querySelector('.table-scroll');
        const scrollTop = scrollEl ? scrollEl.scrollTop : 0;
        const scrollLeft = scrollEl ? scrollEl.scrollLeft : 0;

        tableEl.innerHTML = '';

        // Header row
        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');

        const corner = document.createElement('th');
        corner.className = 'corner';
        headRow.appendChild(corner);

        data.columns.forEach(function (col, cIdx) {
          const th = document.createElement('th');
          th.className = 'col-header';
          th.textContent = colName(cIdx);
          th.style.width = col.width + 'px';
          th.dataset.colIdx = cIdx;

          const handle = document.createElement('div');
          handle.className = 'col-resize';
          handle.addEventListener('mousedown', function (e) { startResize(e, cIdx); });
          th.appendChild(handle);

          th.addEventListener('click', function (e) {
            if (e.target.classList.contains('col-resize')) return;
            selection = { r1: 0, c1: cIdx, r2: data.rows.length - 1, c2: cIdx };
            activeCell = { r: 0, c: cIdx };
            applySelectionStyles();
          });

          headRow.appendChild(th);
        });

        thead.appendChild(headRow);
        tableEl.appendChild(thead);

        // Body
        const tbody = document.createElement('tbody');

        data.rows.forEach(function (row, rIdx) {
          const tr = document.createElement('tr');

          const rowHeader = document.createElement('th');
          rowHeader.className = 'row-header';
          rowHeader.textContent = rIdx + 1;
          rowHeader.dataset.rowIdx = rIdx;
          rowHeader.addEventListener('click', function () {
            selection = { r1: rIdx, c1: 0, r2: rIdx, c2: data.columns.length - 1 };
            activeCell = { r: rIdx, c: 0 };
            applySelectionStyles();
          });
          tr.appendChild(rowHeader);

          data.columns.forEach(function (col, cIdx) {
            const td = document.createElement('td');
            td.className = 'cell';
            td.setAttribute('contenteditable', 'true');
            td.setAttribute('spellcheck', 'false');
            td.dataset.rowIdx = rIdx;
            td.dataset.colIdx = cIdx;
            td.textContent = row.cells[col.id] || '';

            td.addEventListener('mousedown', function (e) {
              onCellMouseDown(e, rIdx, cIdx);
            });

            tr.appendChild(td);
          });

          tbody.appendChild(tr);
        });

        tableEl.appendChild(tbody);
        applySelectionStyles();

        if (scrollEl) {
          scrollEl.scrollTop = scrollTop;
          scrollEl.scrollLeft = scrollLeft;
        }
      }

      // ---------- Mouse selection ----------

      function isInSelection(r, c) {
        if (!selection) return false;
        return r >= selection.r1 && r <= selection.r2 &&
               c >= selection.c1 && c <= selection.c2;
      }

      function isMultiSelection() {
        return selection &&
          (selection.r1 !== selection.r2 || selection.c1 !== selection.c2);
      }

      function normalizeSelection(a, b) {
        return {
          r1: Math.min(a.r, b.r),
          c1: Math.min(a.c, b.c),
          r2: Math.max(a.r, b.r),
          c2: Math.max(a.c, b.c)
        };
      }

      function onCellMouseDown(e, rIdx, cIdx) {
        if (e.button !== 0) return;

        // Клик внутри активного multi-выделения — снимаем и даём обычное редактирование
        if (isMultiSelection() && isInSelection(rIdx, cIdx)) {
          selection = null;
          applySelectionStyles();
          dragging = false;
          return;
        }

        dragging = true;
        dragStarted = false;
        dragAnchor = { r: rIdx, c: cIdx };
        activeCell = { r: rIdx, c: cIdx };
      }

      function onDocMouseMove(e) {
        if (!dragging) return;

        const el = document.elementFromPoint(e.clientX, e.clientY);
        if (!el) return;
        const cell = el.closest && el.closest('.cell');
        if (!cell) return;

        const rIdx = parseInt(cell.dataset.rowIdx, 10);
        const cIdx = parseInt(cell.dataset.colIdx, 10);

        if (!dragStarted) {
          if (rIdx === dragAnchor.r && cIdx === dragAnchor.c) return;
          dragStarted = true;
        }

        e.preventDefault();
        selection = normalizeSelection(dragAnchor, { r: rIdx, c: cIdx });
        applySelectionStyles();
      }

      function onDocMouseUp() {
        if (!dragging) return;
        dragging = false;
        if (dragStarted) {
          dragStarted = false;
          dragAnchor = null;
          return;
        }
        dragAnchor = null;
      }

      // ---------- Resize ----------

      function startResize(e, cIdx) {
        e.preventDefault();
        e.stopPropagation();

        const startX = e.clientX;
        const startWidth = data.columns[cIdx].width;

        function onMove(ev) {
          const delta = ev.clientX - startX;
          const newWidth = Math.max(50, Math.round(startWidth + delta));
          data.columns[cIdx].width = newWidth;

          const th = tableEl.querySelector('.col-header[data-col-idx="' + cIdx + '"]');
          if (th) th.style.width = newWidth + 'px';
        }

        function onUp() {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          pushSnapshot();
          ctx.notifyChange();
        }

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      }

      // ---------- Input ----------

      function onEditorInput(e) {
        const target = e.target;
        if (!target.classList || !target.classList.contains('cell')) return;

        const rIdx = parseInt(target.dataset.rowIdx, 10);
        const cIdx = parseInt(target.dataset.colIdx, 10);
        const colId = data.columns[cIdx].id;

        data.rows[rIdx].cells[colId] = target.textContent;

        ctx.notifyChange();
        schedulePush();
      }

      // ---------- Keyboard navigation ----------

      function focusCell(rIdx, cIdx) {
        const td = cellAt(rIdx, cIdx);
        if (!td) return;
        td.focus();
        const range = document.createRange();
        range.selectNodeContents(td);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        activeCell = { r: rIdx, c: cIdx };
        selection = null;
        applySelectionStyles();
      }

      function moveFocus(delta) {
        let r, c;
        if (activeCell) { r = activeCell.r; c = activeCell.c; }
        else { r = 0; c = 0; }

        const totalCells = data.rows.length * data.columns.length;
        let next = r * data.columns.length + c + delta;

        if (next < 0) next = 0;
        if (next >= totalCells) {
          data.rows.push(makeRow());
          next = totalCells;
          renderTable();
          pushSnapshot();
          ctx.notifyChange();
        }

        const nextR = Math.floor(next / data.columns.length);
        const nextC = next % data.columns.length;
        focusCell(nextR, nextC);
      }

      function onEditorKeyDown(e) {
        const cell = e.target.closest && e.target.closest('.cell');
        if (!cell) return;

        if (e.key === 'Tab') {
          e.preventDefault();
          moveFocus(e.shiftKey ? -1 : 1);
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          moveFocus(data.columns.length);
          return;
        }
        if (e.key === 'Escape' && selection) {
          e.preventDefault();
          selection = null;
          applySelectionStyles();
          return;
        }
      }

      // ---------- Copy / Cut / Paste (TSV) ----------

      function getSelectionTSV() {
        const lines = [];
        for (let r = selection.r1; r <= selection.r2; r++) {
          const row = data.rows[r];
          const cells = [];
          for (let c = selection.c1; c <= selection.c2; c++) {
            const colId = data.columns[c].id;
            const v = row.cells[colId] || '';
            cells.push(String(v).replace(/\t/g, ' ').replace(/\r?\n/g, ' '));
          }
          lines.push(cells.join('\t'));
        }
        return lines.join('\n');
      }

      function onEditorCopy(e) {
        if (!isMultiSelection()) return;
        e.preventDefault();
        e.clipboardData.setData('text/plain', getSelectionTSV());
      }

      function onEditorCut(e) {
        if (!isMultiSelection()) return;
        e.preventDefault();
        e.clipboardData.setData('text/plain', getSelectionTSV());

        for (let r = selection.r1; r <= selection.r2; r++) {
          for (let c = selection.c1; c <= selection.c2; c++) {
            const colId = data.columns[c].id;
            data.rows[r].cells[colId] = '';
          }
        }
        renderTable();
        pushSnapshot();
        ctx.notifyChange();
      }

      function onEditorPaste(e) {
        if (!activeCell && !selection) return;
        e.preventDefault();

        const text = (e.clipboardData || window.clipboardData).getData('text/plain');
        if (!text) return;

        const rowsArr = text.split(/\r?\n/).map(function (line) {
          return line.split('\t');
        });

        const startR = selection ? selection.r1 : activeCell.r;
        const startC = selection ? selection.c1 : activeCell.c;

        const maxCols = Math.max.apply(null, rowsArr.map(function (r) { return r.length; }));
        const needRows = startR + rowsArr.length;
        const needCols = startC + maxCols;

        while (data.rows.length < needRows) data.rows.push(makeRow());
        while (data.columns.length < needCols) data.columns.push(makeColumn());

        for (let i = 0; i < rowsArr.length; i++) {
          for (let j = 0; j < rowsArr[i].length; j++) {
            const r = startR + i;
            const c = startC + j;
            const colId = data.columns[c].id;
            data.rows[r].cells[colId] = rowsArr[i][j];
          }
        }

        // Выделим вставленную область
        selection = {
          r1: startR, c1: startC,
          r2: startR + rowsArr.length - 1,
          c2: startC + maxCols - 1
        };
        activeCell = { r: startR, c: startC };

        renderTable();
        pushSnapshot();
        ctx.notifyChange();
      }

      // ---------- Structural ops ----------

      function addRow() {
        const insertAt = selection ? selection.r2 + 1 :
                         activeCell ? activeCell.r + 1 :
                         data.rows.length;
        data.rows.splice(insertAt, 0, makeRow());
        selection = null;
        activeCell = null;
        renderTable();
        pushSnapshot();
        ctx.notifyChange();
      }

      function deleteRows() {
        if (selection) {
          const count = selection.r2 - selection.r1 + 1;
          if (data.rows.length - count < 1) return;
          data.rows.splice(selection.r1, count);
          selection = null;
        } else if (activeCell) {
          if (data.rows.length < 2) return;
          data.rows.splice(activeCell.r, 1);
          activeCell = null;
        } else {
          return;
        }
        renderTable();
        pushSnapshot();
        ctx.notifyChange();
      }

      function addCol() {
        const insertAt = selection ? selection.c2 + 1 :
                         activeCell ? activeCell.c + 1 :
                         data.columns.length;
        data.columns.splice(insertAt, 0, makeColumn());
        selection = null;
        activeCell = null;
        renderTable();
        pushSnapshot();
        ctx.notifyChange();
      }

      function deleteCols() {
        if (selection) {
          const count = selection.c2 - selection.c1 + 1;
          if (data.columns.length - count < 1) return;
          const deletedIds = data.columns.slice(selection.c1, selection.c2 + 1)
            .map(function (c) { return c.id; });
          data.rows.forEach(function (row) {
            deletedIds.forEach(function (id) { delete row.cells[id]; });
          });
          data.columns.splice(selection.c1, count);
          selection = null;
        } else if (activeCell) {
          if (data.columns.length < 2) return;
          const colId = data.columns[activeCell.c].id;
          data.rows.forEach(function (row) { delete row.cells[colId]; });
          data.columns.splice(activeCell.c, 1);
          activeCell = null;
        } else {
          return;
        }
        renderTable();
        pushSnapshot();
        ctx.notifyChange();
      }

      // ---------- Toolbar ----------

      function buildToolbar() {
        const tb = O.dom.el('div', { className: 'table-toolbar' });

        const buttons = [
          { cmd: 'addRow', label: '+ Строка',    title: 'Добавить строку' },
          { cmd: 'delRow', label: '− Строка',    title: 'Удалить строку' },
          { sep: true },
          { cmd: 'addCol', label: '+ Столбец',   title: 'Добавить столбец' },
          { cmd: 'delCol', label: '− Столбец',   title: 'Удалить столбец' }
        ];

        buttons.forEach(function (b) {
          if (b.sep) {
            tb.appendChild(O.dom.el('span', { className: 'table-tb-sep' }));
            return;
          }
          const btn = O.dom.el('button', {
            type: 'button',
            className: 'table-tb-btn',
            textContent: b.label,
            title: b.title
          });
          btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
          btn.addEventListener('click', function () { handleToolbarClick(b.cmd); });
          tb.appendChild(btn);
        });

        return tb;
      }

      function handleToolbarClick(cmd) {
        switch (cmd) {
          case 'addRow': addRow(); break;
          case 'delRow': deleteRows(); break;
          case 'addCol': addCol(); break;
          case 'delCol': deleteCols(); break;
        }
      }

      // ---------- Public API ----------

      return {
        render: function (parent, content) {
          undoStack = new O.UndoStack(100);

          // Копия контента + нормализация: гарантируем хотя бы 1×1
          data = JSON.parse(JSON.stringify(content || {}));
          if (!Array.isArray(data.columns) || data.columns.length === 0) {
            data.columns = [makeColumn()];
          }
          if (!Array.isArray(data.rows) || data.rows.length === 0) {
            data.rows = [makeRow()];
          }
          // Гарантируем width у каждой колонки
          data.columns.forEach(function (col) {
            if (!col.id) col.id = O.dom.uid('c');
            if (!col.width) col.width = 120;
          });

          lastSnapshot = JSON.stringify(data);
          undoStack.push(lastSnapshot);

          const wrap = O.dom.el('div', { className: 'table-editor' });
          const toolbar = buildToolbar();
          const scroll = O.dom.el('div', { className: 'table-scroll' });
          const wrapEl = O.dom.el('div', { className: 'table-wrap' });

          tableEl = document.createElement('table');
          tableEl.className = 'table-grid';

          wrapEl.appendChild(tableEl);
          scroll.appendChild(wrapEl);
          wrap.appendChild(toolbar);
          wrap.appendChild(scroll);
          parent.appendChild(wrap);

          editorEl = wrap;

          editorEl.addEventListener('input', onEditorInput);
          editorEl.addEventListener('keydown', onEditorKeyDown);
          editorEl.addEventListener('copy', onEditorCopy);
          editorEl.addEventListener('cut', onEditorCut);
          editorEl.addEventListener('paste', onEditorPaste);

          document.addEventListener('mousemove', onDocMouseMove);
          document.addEventListener('mouseup', onDocMouseUp);

          renderTable();
        },

        getContent: function () {
          return data;
        },

        undo: function () {
          flushPendingPush();
          const prev = undoStack.undo();
          if (prev !== null) {
            data = JSON.parse(prev);
            lastSnapshot = prev;
            selection = null;
            activeCell = null;
            renderTable();
            ctx.notifyChange();
            return true;
          }
          return false;
        },

        redo: function () {
          const next = undoStack.redo();
          if (next !== null) {
            data = JSON.parse(next);
            lastSnapshot = next;
            selection = null;
            activeCell = null;
            renderTable();
            ctx.notifyChange();
            return true;
          }
          return false;
        },

        destroy: function () {
          document.removeEventListener('mousemove', onDocMouseMove);
          document.removeEventListener('mouseup', onDocMouseUp);
          editorEl = null;
          tableEl = null;
          undoStack = null;
          data = null;
          selection = null;
          activeCell = null;
          if (pendingPushTimer) {
            clearTimeout(pendingPushTimer);
            pendingPushTimer = null;
          }
        }
      };
    }
  };
})(window.Officework = window.Officework || {});