/*!
 * Officework — Core / fileio.js
 * Единая асинхронная точка входа для файловой работы:
 * открытие/сохранение (File System Access API с фолбэком на <input type="file">
 * и Blob + <a download>), чтение в текст/DataURL, зоны drag-and-drop.
 * При любом сбое эмитит событие 'fileio:error' (OW.core). IIFE → window.OW.fileio.
 */
(function () {
  'use strict';

  const OW = window.OW;
  const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 МБ

  /**
   * Эмит события ошибки — единая точка оповещения UI.
   * @param {string} message описание для пользователя.
   * @param {Error} [err] исходная ошибка (в консоль).
   */
  function emitError(message, err) {
    if (err) console.error('[OW.fileio]', message, err);
    OW.core.emit('fileio:error', { message });
  }

  /** Нормализовать расширения: без точек, в нижнем регистре. */
  const normalizeExts = (extensions) => (extensions || []).map((e) => e.replace(/^\./, '').toLowerCase());

  /** Проверить размер, при превышении кинуть понятную ошибку. */
  function checkSize(size) {
    if (size > MAX_FILE_SIZE) {
      const mb = (MAX_FILE_SIZE / 1024 / 1024).toString();
      throw new Error(`Файл больше ${mb} МБ и не может быть открыт.`);
    }
  }

  /* ---------- Чтение ---------- */

  /**
   * Промисифицированное чтение File/Blob как текст.
   * @param {File|Blob} file исходный файл.
   * @returns {Promise<string>} содержимое.
   */
  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error('Не удалось прочитать файл.'));
      reader.readAsText(file);
    });
  }

  /**
   * Промисифицированное чтение File/Blob как Data URL.
   * @param {File|Blob} file исходный файл.
   * @returns {Promise<string>} data: URL.
   */
  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error('Не удалось прочитать файл.'));
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Открытие ---------- */

  /** Открытие через File System Access API. */
  async function openViaFsAccess(extensions, description) {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{
        description: description || 'Файл Officework',
        accept: { 'application/json': extensions.map((e) => '.' + e) },
      }],
    });
    const file = await handle.getFile();
    checkSize(file.size);
    return { name: file.name, content: await readFileAsText(file), handle };
  }

  /** Фолбэк: скрытый <input type="file">. */
  function openViaInput(extensions) {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      if (extensions.length) {
        input.accept = extensions.map((e) => '.' + e).join(',');
      }
      input.style.display = 'none';
      document.body.appendChild(input);
      let settled = false;
      const cleanup = () => {
        if (input.parentNode) input.parentNode.removeChild(input);
      };
      input.addEventListener('change', async () => {
        if (settled) return;
        const file = input.files && input.files[0];
        cleanup();
        if (!file) { settled = true; reject(new Error('Файл не выбран.')); return; }
        try {
          checkSize(file.size);
          const content = await readFileAsText(file);
          settled = true;
          resolve({ name: file.name, content, handle: null });
        } catch (err) {
          settled = true;
          reject(err);
        }
      });
      input.addEventListener('cancel', () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Файл не выбран.'));
      });
      input.click();
    });
  }

  /**
   * Открыть файл.
   * @param {{ extensions: string[], description?: string }} options расширения без точек.
   * @returns {Promise<{ name: string, content: string, handle?: FileSystemFileHandle }>}
   * @throws Отклоняет с понятной ошибкой (в т.ч. при >20 МБ и отмене диалога).
   */
  async function openFile(options) {
    const { extensions, description } = options || {};
    const exts = normalizeExts(extensions);
    try {
      if (typeof window.showOpenFilePicker === 'function') {
        return await openViaFsAccess(exts, description);
      }
      return await openViaInput(exts);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Открытие файла отменено.');
      }
      throw err;
    }
  }

  /* ---------- Сохранение ---------- */

  /** Запросить permission на запись, если нужно. */
  async function ensureWritePermission(handle) {
    if (!handle || typeof handle.queryPermission !== 'function') return false;
    const opts = { mode: 'readwrite' };
    if ((await handle.queryPermission(opts)) === 'granted') return true;
    if (typeof handle.requestPermission === 'function') {
      return (await handle.requestPermission(opts)) === 'granted';
    }
    return false;
  }

  /**
   * Сохранить через существующий handle.
   * @param {FileSystemFileHandle} handle handle из openFile/saveFileAs.
   * @param {{ content: string, suggestedName?: string }} options данные.
   * @returns {Promise<{ ok: boolean, handle: FileSystemFileHandle|null }>}
   */
  async function saveFile(handle, options) {
    if (!handle) {
      emitError('Нет handle для сохранения — используйте saveFileAs().');
      return { ok: false, handle: null };
    }
    try {
      if (!(await ensureWritePermission(handle))) {
        emitError('Нет разрешения на запись в этот файл.');
        return { ok: false, handle };
      }
      const writable = await handle.createWritable();
      await writable.write(options.content);
      await writable.close();
      return { ok: true, handle };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        emitError('Сохранение отменено.');
      } else {
        emitError('Не удалось сохранить файл.', err);
      }
      return { ok: false, handle };
    }
  }

  /** Фолбэк сохранения: Blob + <a download>. */
  function saveViaDownload(content, suggestedName) {
    return new Promise((resolve) => {
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = suggestedName || 'document';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
        resolve({ ok: true, handle: null });
      }, 100);
    });
  }

  /**
   * Сохранить как (диалог «Сохранить как»).
   * @param {{ content: string, suggestedName?: string, extensions?: string[] }} options параметры.
   * @returns {Promise<{ ok: boolean, handle: FileSystemFileHandle|null }>}
   */
  async function saveFileAs(options) {
    const { content, suggestedName, extensions } = options || {};
    const exts = normalizeExts(extensions);
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: suggestedName || 'document',
          types: exts.length
            ? [{ description: 'Файл Officework', accept: { 'application/json': exts.map((e) => '.' + e) } }]
            : undefined,
        });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        return { ok: true, handle };
      } catch (err) {
        if (err && err.name === 'AbortError') {
          emitError('Сохранение отменено.');
        } else {
          emitError('Не удалось сохранить файл.', err);
        }
        return { ok: false, handle: null };
      }
    }
    return saveViaDownload(content, suggestedName);
  }

  /* ---------- Drag-and-drop ---------- */

  /**
   * Сделать элемент зоной приёма файлов.
   * Подсветка при dragover, фильтрация по расширениям, тост об ошибке
   * для неподходящих файлов. При дропе вызывает onFile с распарсенным содержимым.
   * @param {HTMLElement} el зона.
   * @param {{ extensions: string[], onFile: Function, onError?: Function }} options onFile({ name, content, extension }).
   * @returns {Function} функция отключения зоны.
   */
  function makeDropZone(el, options) {
    const exts = normalizeExts(options.extensions);
    const { onFile } = options;
    const onError = options.onError || ((message) => OW.core.emit('fileio:error', { message }));

    let depth = 0;

    const matches = (name) =>
      !exts.length || exts.includes(String(name).split('.').pop().toLowerCase());

    const onDragEnter = (e) => {
      e.preventDefault();
      depth += 1;
      el.classList.add('ow-drop-active');
    };
    const onDragOver = (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const onDragLeave = (e) => {
      e.preventDefault();
      depth = Math.max(0, depth - 1);
      if (depth === 0) el.classList.remove('ow-drop-active');
    };
    const onDrop = async (e) => {
      e.preventDefault();
      depth = 0;
      el.classList.remove('ow-drop-active');
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      const file = files[0];
      if (!matches(file.name)) {
        const allowed = exts.length ? '.' + exts.join(', .') : 'любые';
        onError(`Неподходящий файл. Разрешены: ${allowed}.`);
        return;
      }
      try {
        checkSize(file.size);
        const content = await readFileAsText(file);
        if (typeof onFile === 'function') {
          onFile({ name: file.name, content, extension: String(file.name).split('.').pop().toLowerCase() });
        }
      } catch (err) {
        onError(err.message || 'Не удалось прочитать файл.');
      }
    };

    el.addEventListener('dragenter', onDragEnter);
    el.addEventListener('dragover', onDragOver);
    el.addEventListener('dragleave', onDragLeave);
    el.addEventListener('drop', onDrop);
    el.classList.add('ow-dropzone');

    /** Отключить зону и снять слушатели. */
    return () => {
      el.removeEventListener('dragenter', onDragEnter);
      el.removeEventListener('dragover', onDragOver);
      el.removeEventListener('dragleave', onDragLeave);
      el.removeEventListener('drop', onDrop);
      el.classList.remove('ow-dropzone', 'ow-drop-active');
    };
  }

  OW.fileio = { openFile, saveFile, saveFileAs, readFileAsText, readFileAsDataURL, makeDropZone };
})();