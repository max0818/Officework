(function (O) {
  O.editors = O.editors || {};

  const SLIDE_W = 1280;
  const SLIDE_H = 720;
  const THUMB_W = 160;
  const THUMB_SCALE = THUMB_W / SLIDE_W;

  function makeSlide() {
    return { id: O.dom.uid('s'), background: '#ffffff', elements: [] };
  }
  function makeTextElement(x, y) {
    return {
      id: O.dom.uid('e'), type: 'text',
      x: x || 100, y: y || 100, w: 400, h: 100, rotation: 0,
      text: 'Текст',
      style: { fontSize: 32, color: '#000000', fontWeight: 'normal', textAlign: 'left' }
    };
  }
  function makeImageElement(x, y, w, h, src) {
    return {
      id: O.dom.uid('e'), type: 'image',
      x: x || 100, y: y || 100, w: w || 300, h: h || 200, rotation: 0,
      src: src
    };
  }
  function loadImageDimensions(dataUrl) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
      img.onerror = function () { reject(new Error('Failed to load image')); };
      img.src = dataUrl;
    });
  }

  O.editors.slide = {
    create: function (ctx) {
      let editorEl = null;
      let slidesListEl = null;
      let stageEl = null;
      let canvasEl = null;
      let undoStack = null;
      let lastSnapshot = '';
      let pendingPushTimer = null;

      let data = null;
      let activeSlideIdx = 0;
      let activeElementId = null;
      let editingTextId = null;
      let scaleFactor = 1;
      let elDomMap = {};

      let resizeListener = null;
      let keydownListener = null;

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

      // ---------- Helpers ----------

      function currentSlide() {
        return data.slides[activeSlideIdx];
      }
      function findElement(id) {
        const slide = currentSlide();
        if (!slide) return null;
        for (let i = 0; i < slide.elements.length; i++) {
          if (slide.elements[i].id === id) return slide.elements[i];
        }
        return null;
      }
      function selectElement(id) {
        if (editingTextId && editingTextId !== id) stopEditing();
        activeElementId = id;
        applySelectionStyles();
      }
      function applySelectionStyles() {
        if (!canvasEl) return;
        canvasEl.querySelectorAll('.slide-element.selected')
          .forEach(function (el) { el.classList.remove('selected'); });
        if (!activeElementId) return;
        const dom = elDomMap[activeElementId];
        if (dom) dom.classList.add('selected');
      }

      function stopEditing() {
        if (!editingTextId) return;
        const dom = elDomMap[editingTextId];
        if (dom) {
          const content = dom.querySelector('.slide-element-text');
          if (content) {
            content.setAttribute('contenteditable', 'false');
            content.blur();
          }
        }
        editingTextId = null;
      }

      // ---------- Scale ----------

      function recomputeScale() {
        if (!stageEl || !canvasEl) return;
        const rect = stageEl.getBoundingClientRect();
        const pad = 40;
        const sx = (rect.width - pad) / SLIDE_W;
        const sy = (rect.height - pad) / SLIDE_H;
        scaleFactor = Math.max(0.1, Math.min(sx, sy, 1));
        canvasEl.style.transform = 'scale(' + scaleFactor + ')';
      }

      // ---------- Slides list ----------

      function renderSlidesList() {
        slidesListEl.innerHTML = '';

        const addBtn = O.dom.el('button', {
          type: 'button',
          className: 'slide-add-btn',
          innerHTML: O.icons.plus + '<span>Слайд</span>',
          title: 'Добавить слайд',
          onclick: function () { addSlide(); }
        });
        slidesListEl.appendChild(addBtn);

        data.slides.forEach(function (slide, idx) {
          const item = O.dom.el('div', {
            className: 'slide-thumb' + (idx === activeSlideIdx ? ' active' : ''),
            'data-idx': idx
          });

          item.appendChild(O.dom.el('div', { className: 'slide-thumb-num', textContent: String(idx + 1) }));
          item.appendChild(renderThumb(slide));

          item.addEventListener('click', function () { selectSlide(idx); });
          item.addEventListener('contextmenu', function (e) {
            e.preventDefault();
            O.ui.contextMenu(e.clientX, e.clientY, [
              { label: 'Дублировать', onClick: function () { duplicateSlide(idx); } },
              { label: 'Переместить выше', onClick: function () { moveSlide(idx, -1); } },
              { label: 'Переместить ниже', onClick: function () { moveSlide(idx, 1); } },
              { separator: true },
              { label: 'Удалить', danger: true, onClick: function () { deleteSlide(idx); } }
            ]);
          });

          slidesListEl.appendChild(item);
        });
      }

      function renderThumb(slide) {
        const thumb = O.dom.el('div', { className: 'slide-thumb-inner' });
        thumb.style.background = slide.background || '#ffffff';

        const inner = O.dom.el('div', { className: 'slide-thumb-canvas' });
        inner.style.width = SLIDE_W + 'px';
        inner.style.height = SLIDE_H + 'px';
        inner.style.transform = 'scale(' + THUMB_SCALE + ')';
        inner.style.transformOrigin = 'top left';

        slide.elements.forEach(function (el) {
          const dom = buildElementDOM(el, false);
          if (dom) inner.appendChild(dom);
        });

        thumb.appendChild(inner);
        return thumb;
      }

      // ---------- Canvas render ----------

      function renderCanvas() {
        if (!canvasEl) return;
        canvasEl.innerHTML = '';
        elDomMap = {};

        const slide = currentSlide();
        if (!slide) return;

        canvasEl.style.background = slide.background || '#ffffff';

        slide.elements.forEach(function (el) {
          const dom = buildElementDOM(el, true);
          if (dom) {
            elDomMap[el.id] = dom;
            canvasEl.appendChild(dom);
          }
        });

        applySelectionStyles();
        recomputeScale();
      }

      function buildElementDOM(el, interactive) {
        const dom = O.dom.el('div', {
          className: 'slide-element slide-element-' + el.type,
          'data-id': el.id
        });
        applyElementStyle(dom, el);

        if (el.type === 'text') {
          const content = O.dom.el('div', {
            className: 'slide-element-text',
            textContent: el.text || '',
            contenteditable: 'false',
            spellcheck: 'false'
          });
          content.style.fontSize = (el.style && el.style.fontSize ? el.style.fontSize : 32) + 'px';
          content.style.color = (el.style && el.style.color) || '#000000';
          content.style.fontWeight = (el.style && el.style.fontWeight) || 'normal';
          content.style.textAlign = (el.style && el.style.textAlign) || 'left';
          dom.appendChild(content);
        } else if (el.type === 'image') {
          const img = O.dom.el('img', { className: 'slide-element-img', src: el.src || '' });
          img.draggable = false;
          dom.appendChild(img);
        }

        if (interactive) {
          attachInteractions(dom, el);
        }
        return dom;
      }

      function applyElementStyle(dom, el) {
        dom.style.left = el.x + 'px';
        dom.style.top = el.y + 'px';
        dom.style.width = el.w + 'px';
        dom.style.height = el.h + 'px';
        dom.style.transform = 'rotate(' + (el.rotation || 0) + 'deg)';
      }

      function updateElementDOM(el) {
        const dom = elDomMap[el.id];
        if (dom) applyElementStyle(dom, el);
      }

      // ---------- Interactions ----------

      function attachInteractions(dom, el) {
        // mousedown — начало drag или выделения
        dom.addEventListener('mousedown', function (e) {
          if (e.button !== 0) return;
          if (e.target.closest('.slide-element-handle, .slide-element-rotate')) return;
          if (e.target.closest('.slide-element-text[contenteditable="true"]')) return;

          if (editingTextId && editingTextId !== el.id) stopEditing();

          selectElement(el.id);
          editorEl && editorEl.focus();

          const startX = e.clientX;
          const startY = e.clientY;
          const origX = el.x, origY = el.y;
          let dragged = false;

          function onMove(ev) {
            const dx = (ev.clientX - startX) / scaleFactor;
            const dy = (ev.clientY - startY) / scaleFactor;
            if (!dragged && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) dragged = true;
            if (!dragged) return;
            el.x = Math.round(origX + dx);
            el.y = Math.round(origY + dy);
            updateElementDOM(el);
          }
          function onUp() {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            if (dragged) {
              pushSnapshot();
              ctx.notifyChange();
            }
          }
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
          e.preventDefault();
        });

        // double click — режим редактирования текста
        if (el.type === 'text') {
          dom.addEventListener('dblclick', function (e) {
            e.stopPropagation();
            startEditing(el);
          });
        }

        // handles
        ['tl', 'tr', 'bl', 'br'].forEach(function (corner) {
          const h = O.dom.el('div', { className: 'slide-element-handle ' + corner });
          h.addEventListener('mousedown', function (e) { startResize(e, el, corner); });
          dom.appendChild(h);
        });

        const rot = O.dom.el('div', { className: 'slide-element-rotate', title: 'Повернуть' });
        rot.addEventListener('mousedown', function (e) { startRotate(e, el); });
        dom.appendChild(rot);
      }

      function startResize(e, el, corner) {
        e.preventDefault();
        e.stopPropagation();

        const startX = e.clientX;
        const startY = e.clientY;
        const orig = { x: el.x, y: el.y, w: el.w, h: el.h };

        function onMove(ev) {
          const dx = (ev.clientX - startX) / scaleFactor;
          const dy = (ev.clientY - startY) / scaleFactor;

          if (corner === 'br') {
            el.w = Math.max(40, Math.round(orig.w + dx));
            el.h = Math.max(30, Math.round(orig.h + dy));
          } else if (corner === 'bl') {
            const nw = Math.max(40, Math.round(orig.w - dx));
            el.x = orig.x + (orig.w - nw);
            el.w = nw;
            el.h = Math.max(30, Math.round(orig.h + dy));
          } else if (corner === 'tr') {
            el.w = Math.max(40, Math.round(orig.w + dx));
            const nh = Math.max(30, Math.round(orig.h - dy));
            el.y = orig.y + (orig.h - nh);
            el.h = nh;
          } else if (corner === 'tl') {
            const nw = Math.max(40, Math.round(orig.w - dx));
            const nh = Math.max(30, Math.round(orig.h - dy));
            el.x = orig.x + (orig.w - nw);
            el.y = orig.y + (orig.h - nh);
            el.w = nw; el.h = nh;
          }
          updateElementDOM(el);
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

      function startRotate(e, el) {
        e.preventDefault();
        e.stopPropagation();

        const dom = elDomMap[el.id];
        if (!dom) return;
        const rect = dom.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        function onMove(ev) {
          const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI;
          el.rotation = Math.round(angle + 90);
          updateElementDOM(el);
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

      // ---------- Text editing ----------

      function startEditing(el) {
        const dom = elDomMap[el.id];
        if (!dom) return;
        const content = dom.querySelector('.slide-element-text');
        if (!content) return;

        editingTextId = el.id;
        content.setAttribute('contenteditable', 'true');
        content.focus();

        // Курсор в конец
        const range = document.createRange();
        range.selectNodeContents(content);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);

        content.addEventListener('input', function handler() {
          el.text = content.textContent;
          ctx.notifyChange();
          schedulePush();
        });

        content.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            document.execCommand('insertText', false, '\n');
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            stopEditing();
          }
        });

        content.addEventListener('blur', function () {
          editingTextId = null;
          content.setAttribute('contenteditable', 'false');
        });
      }

      // ---------- Slide ops ----------

      function addSlide() {
        const newSlide = makeSlide();
        data.slides.splice(activeSlideIdx + 1, 0, newSlide);
        activeSlideIdx++;
        activeElementId = null;
        renderSlidesList();
        renderCanvas();
        pushSnapshot();
        ctx.notifyChange();
      }

      function duplicateSlide(idx) {
        const copy = JSON.parse(JSON.stringify(data.slides[idx]));
        copy.id = O.dom.uid('s');
        copy.elements.forEach(function (el) { el.id = O.dom.uid('e'); });
        data.slides.splice(idx + 1, 0, copy);
        activeSlideIdx = idx + 1;
        activeElementId = null;
        renderSlidesList();
        renderCanvas();
        pushSnapshot();
        ctx.notifyChange();
      }

      function deleteSlide(idx) {
        if (data.slides.length <= 1) {
          O.ui.toast('Нельзя удалить единственный слайд', 'error');
          return;
        }
        data.slides.splice(idx, 1);
        if (activeSlideIdx >= data.slides.length) activeSlideIdx = data.slides.length - 1;
        activeElementId = null;
        renderSlidesList();
        renderCanvas();
        pushSnapshot();
        ctx.notifyChange();
      }

      function moveSlide(idx, dir) {
        const target = idx + dir;
        if (target < 0 || target >= data.slides.length) return;
        const tmp = data.slides[idx];
        data.slides[idx] = data.slides[target];
        data.slides[target] = tmp;
        if (activeSlideIdx === idx) activeSlideIdx = target;
        else if (activeSlideIdx === target) activeSlideIdx = idx;
        renderSlidesList();
        renderCanvas();
        pushSnapshot();
        ctx.notifyChange();
      }

      function selectSlide(idx) {
        if (idx === activeSlideIdx) return;
        stopEditing();
        activeSlideIdx = idx;
        activeElementId = null;
        renderSlidesList();
        renderCanvas();
      }

      // ---------- Element ops ----------

      function addTextElement() {
        const el = makeTextElement(
          Math.round(SLIDE_W / 2 - 200),
          Math.round(SLIDE_H / 2 - 50)
        );
        currentSlide().elements.push(el);
        activeElementId = el.id;
        renderCanvas();
        pushSnapshot();
        ctx.notifyChange();
      }

      function pickImage() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = true;
        input.onchange = function () {
          if (input.files && input.files.length > 0) {
            Array.from(input.files).forEach(function (f) { addImageFromFile(f); });
          }
        };
        input.click();
      }

      function addImageFromFile(file, dropX, dropY) {
        if (!file.type || file.type.indexOf('image/') !== 0) return;
        O.media.readImage(file, 5 * 1024 * 1024).then(function (imgData) {
          const dataUrl = O.media.base64ToDataURL(imgData.mime, imgData.data);
          return loadImageDimensions(dataUrl).then(function (dim) {
            const maxW = 600, maxH = 400;
            const ratio = Math.min(maxW / dim.w, maxH / dim.h, 1);
            const w = Math.round(dim.w * ratio);
            const h = Math.round(dim.h * ratio);
            const x = typeof dropX === 'number' ? Math.round(dropX - w / 2) : Math.round(SLIDE_W / 2 - w / 2);
            const y = typeof dropY === 'number' ? Math.round(dropY - h / 2) : Math.round(SLIDE_H / 2 - h / 2);
            const el = makeImageElement(x, y, w, h, dataUrl);
            currentSlide().elements.push(el);
            activeElementId = el.id;
            renderCanvas();
            pushSnapshot();
            ctx.notifyChange();
          });
        }).catch(function (err) {
          O.ui.toast('Не удалось вставить изображение (' + err.message + ')', 'error');
        });
      }

      function deleteActiveElement() {
        if (!activeElementId) return;
        const slide = currentSlide();
        const idx = slide.elements.findIndex(function (e) { return e.id === activeElementId; });
        if (idx === -1) return;
        slide.elements.splice(idx, 1);
        activeElementId = null;
        renderCanvas();
        pushSnapshot();
        ctx.notifyChange();
      }

      // ---------- Toolbar ----------

      function buildToolbar() {
        const tb = O.dom.el('div', { className: 'slide-toolbar' });

        const buttons = [
          { cmd: 'addText',  label: '+ Текст',    title: 'Добавить текст' },
          { cmd: 'addImage', label: '+ Картинка', title: 'Добавить изображение' },
          { sep: true },
          { cmd: 'delete',   label: 'Удалить',    title: 'Удалить выделенный элемент (Delete)', danger: true }
        ];

        buttons.forEach(function (b) {
          if (b.sep) {
            tb.appendChild(O.dom.el('span', { className: 'slide-tb-sep' }));
            return;
          }
          const btn = O.dom.el('button', {
            type: 'button',
            className: 'slide-tb-btn' + (b.danger ? ' slide-tb-btn-danger' : ''),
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
          case 'addText': addTextElement(); break;
          case 'addImage': pickImage(); break;
          case 'delete': deleteActiveElement(); break;
        }
      }

      // ---------- Keydown ----------

      function onKeyDown(e) {
        const ae = document.activeElement;
        const isEditable = ae && (
          ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' ||
          (ae.isContentEditable && ae.classList.contains('slide-element-text'))
        );

        if ((e.key === 'Delete' || e.key === 'Backspace') && !isEditable && activeElementId) {
          e.preventDefault();
          deleteActiveElement();
          return;
        }
        if (e.key === 'Escape') {
          if (editingTextId) return; // обрабатывается в content
          if (activeElementId) {
            selectElement(null);
            e.preventDefault();
          }
        }
      }

      // ---------- Public API ----------

      return {
        render: function (parent, content) {
          undoStack = new O.UndoStack(100);

          data = JSON.parse(JSON.stringify(content || {}));
          if (!Array.isArray(data.slides) || data.slides.length === 0) {
            data.slides = [makeSlide()];
          }
          data.slides.forEach(function (slide) {
            if (!slide.id) slide.id = O.dom.uid('s');
            if (!slide.background) slide.background = '#ffffff';
            if (!Array.isArray(slide.elements)) slide.elements = [];
            slide.elements.forEach(function (el) {
              if (!el.id) el.id = O.dom.uid('e');
              if (typeof el.rotation !== 'number') el.rotation = 0;
            });
          });

          lastSnapshot = JSON.stringify(data);
          undoStack.push(lastSnapshot);

          activeSlideIdx = 0;
          activeElementId = null;
          editingTextId = null;

          editorEl = O.dom.el('div', { className: 'slide-editor', tabindex: '-1' });

          const toolbar = buildToolbar();

          const body = O.dom.el('div', { className: 'slide-body' });
          slidesListEl = O.dom.el('aside', { className: 'slide-list' });
          const main = O.dom.el('div', { className: 'slide-main' });
          stageEl = O.dom.el('div', { className: 'slide-stage' });
          canvasEl = O.dom.el('div', { className: 'slide-canvas' });

          stageEl.appendChild(canvasEl);
          main.appendChild(stageEl);
          body.appendChild(slidesListEl);
          body.appendChild(main);
          editorEl.appendChild(toolbar);
          editorEl.appendChild(body);
          parent.appendChild(editorEl);

          // Клик по канвасу (пустое место) — снять выделение
          canvasEl.addEventListener('mousedown', function (e) {
            if (e.target === canvasEl) {
              stopEditing();
              selectElement(null);
              editorEl.focus();
            }
          });

          // Drop картинки на канвас
          canvasEl.addEventListener('dragover', function (e) { e.preventDefault(); });
          canvasEl.addEventListener('drop', function (e) {
            const files = e.dataTransfer && e.dataTransfer.files;
            if (!files || files.length === 0) return;
            const images = Array.from(files).filter(function (f) {
              return f.type && f.type.indexOf('image/') === 0;
            });
            if (images.length === 0) return;
            e.preventDefault();
            const rect = canvasEl.getBoundingClientRect();
            const dropX = (e.clientX - rect.left) / scaleFactor;
            const dropY = (e.clientY - rect.top) / scaleFactor;
            images.forEach(function (f) { addImageFromFile(f, dropX, dropY); });
          });

          editorEl.addEventListener('keydown', onKeyDown);

          renderSlidesList();
          renderCanvas();

          // Ресайз окна
          resizeListener = function () { recomputeScale(); };
          window.addEventListener('resize', resizeListener);

          // Первичный расчёт масштаба (после того как DOM отрисован)
          requestAnimationFrame(function () { recomputeScale(); });
        },

        getContent: function () { return data; },

        undo: function () {
          flushPendingPush();
          const prev = undoStack.undo();
          if (prev !== null) {
            data = JSON.parse(prev);
            lastSnapshot = prev;
            if (activeSlideIdx >= data.slides.length) activeSlideIdx = data.slides.length - 1;
            activeElementId = null;
            editingTextId = null;
            renderSlidesList();
            renderCanvas();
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
            if (activeSlideIdx >= data.slides.length) activeSlideIdx = data.slides.length - 1;
            activeElementId = null;
            editingTextId = null;
            renderSlidesList();
            renderCanvas();
            ctx.notifyChange();
            return true;
          }
          return false;
        },

        destroy: function () {
          if (resizeListener) {
            window.removeEventListener('resize', resizeListener);
            resizeListener = null;
          }
          editorEl = null;
          slidesListEl = null;
          stageEl = null;
          canvasEl = null;
          undoStack = null;
          data = null;
          elDomMap = {};
          if (pendingPushTimer) {
            clearTimeout(pendingPushTimer);
            pendingPushTimer = null;
          }
        }
      };
    }
  };
})(window.Officework = window.Officework || {});