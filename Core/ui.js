/*!
 * Officework — Core / ui.js
 * UI-компоненты на чистом DOM: тосты, модалка (focus trap), confirm/prompt,
 * контекстное меню, тулбар, хоткеи, тема. Пользовательский текст — только через
 * textContent (защита от XSS). IIFE, экспортирует window.OW.ui.
 */
(function () {
  'use strict';

  const OW = window.OW;
  const { $ } = OW.core;

  /* ---------- Тема ---------- */

  const THEME_KEY = 'theme';
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  let mediaListener = null;

  /** Применить data-theme на <html>. */
  function applyTheme(theme) {
    const resolved = theme === 'system' ? (mediaQuery.matches ? 'dark' : 'light') : theme;
    document.documentElement.setAttribute('data-theme', resolved);
    return resolved;
  }

  /**
   * Получить текущую тему ('light' | 'dark' | 'system').
   * @returns {string}
   */
  function getTheme() {
    const stored = OW.storage.getSetting(THEME_KEY, 'system');
    return ['light', 'dark', 'system'].includes(stored) ? stored : 'system';
  }

  /**
   * Установить тему. При 'system' — следим за prefers-color-scheme.
   * @param {'light'|'dark'|'system'} theme
   */
  function setTheme(theme) {
    if (!['light', 'dark', 'system'].includes(theme)) {
      console.warn('[OW.ui] Неизвестная тема:', theme);
      return;
    }
    OW.storage.setSetting(THEME_KEY, theme);
    applyTheme(theme);
    if (theme === 'system') {
      if (!mediaListener) {
        mediaListener = () => applyTheme('system');
        mediaQuery.addEventListener('change', mediaListener);
      }
    } else if (mediaListener) {
      mediaQuery.removeEventListener('change', mediaListener);
      mediaListener = null;
    }
  }

  // Инициализация темы до загрузки контента.
  applyTheme(getTheme());
  if (getTheme() === 'system') {
    mediaListener = () => applyTheme('system');
    mediaQuery.addEventListener('change', mediaListener);
  }

  /* ---------- Тосты ---------- */

  /** @type {HTMLElement|null} контейнер стека тостов. */
  let toastStack = null;

  /**
   * Показать тост в правом нижнем углу.
   * @param {string} message текст (через textContent).
   * @param {{ type?: 'info'|'success'|'error', duration?: number }} [options]
   * @returns {HTMLElement} элемент тоста.
   */
  function toast(message, options) {
    const opts = options || {};
    const type = opts.type || 'info';
    const duration = typeof opts.duration === 'number' ? opts.duration : 3000;

    if (!toastStack || !toastStack.isConnected) {
      toastStack = document.createElement('div');
      toastStack.className = 'ow-toast-stack';
      document.body.appendChild(toastStack);
    }

    const el = document.createElement('div');
    el.className = `ow-toast ow-toast-${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const text = document.createElement('span');
    text.className = 'ow-toast-text';
    text.textContent = String(message);
    el.appendChild(text);
    toastStack.appendChild(el);

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timer);
      el.classList.add('ow-toast-out');
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
    };
    el.addEventListener('click', dismiss);
    const timer = setTimeout(dismiss, duration);
    return el;
  }

  /* ---------- Модалка ---------- */

  /**
   * Показать модальное окно.
   * @param {{ title: string, body: (HTMLElement|string), actions: Array<{ label: string, kind?: 'primary'|'default'|'danger', onClick?: Function }>, onClose?: Function }} options
   * @returns {{ close: Function, el: HTMLElement }}
   */
  function showModal(options) {
    const previouslyFocused = document.activeElement;

    const overlay = document.createElement('div');
    overlay.className = 'ow-modal-overlay';

    const dialog = document.createElement('div');
    dialog.className = 'ow-modal';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    const header = document.createElement('div');
    header.className = 'ow-modal-header';
    const titleEl = document.createElement('h2');
    titleEl.className = 'ow-modal-title';
    titleEl.textContent = String(options.title || '');
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ow-modal-close';
    closeBtn.setAttribute('aria-label', 'Закрыть');
    closeBtn.textContent = '×';
    header.appendChild(titleEl);
    header.appendChild(closeBtn);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'ow-modal-body';
    if (options.body instanceof HTMLElement) {
      bodyEl.appendChild(options.body);
    } else {
      const p = document.createElement('p');
      p.textContent = String(options.body == null ? '' : options.body);
      bodyEl.appendChild(p);
    }

    const footer = document.createElement('div');
    footer.className = 'ow-modal-footer';

    const focusables = () => Array.from(
      dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    ).filter((n) => !n.disabled);

    const handle = { el: dialog, close };

    /** Закрыть модалку и вернуть фокус вызывающему элементу. */
    function close() {
      document.removeEventListener('keydown', onKeyDown, true);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (typeof options.onClose === 'function') {
        try { options.onClose(); } catch (err) { console.error('[OW.ui] onClose:', err); }
      }
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
        return;
      }
      if (e.key === 'Tab') {
        // Фокус-ловушка.
        const nodes = focusables();
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    (options.actions || []).forEach((action) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ow-btn ow-btn-${action.kind || 'default'}`;
      btn.textContent = String(action.label);
      btn.addEventListener('click', () => {
        if (typeof action.onClick === 'function') action.onClick(handle);
        if (!action.keepOpen) close();
      });
      footer.appendChild(btn);
    });

    dialog.appendChild(header);
    dialog.appendChild(bodyEl);
    if (footer.childNodes.length) dialog.appendChild(footer);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('mousedown', (e) => {
      if (e.target === overlay) close();
    });
    document.addEventListener('keydown', onKeyDown, true);

    const nodes = focusables();
    (nodes[1] || nodes[0] || dialog).focus(); // первый фокус — не крестик
    return handle;
  }

  /**
   * Удобный confirm поверх showModal.
   * @param {string} message текст.
   * @param {{ danger?: boolean }} [options] danger — красная кнопка «Подтвердить».
   * @returns {Promise<boolean>} true, если подтверждено.
   */
  function showConfirm(message, options) {
    const opts = options || {};
    return new Promise((resolve) => {
      let settled = false;
      const done = (value) => { if (!settled) { settled = true; resolve(value); } };
      showModal({
        title: 'Подтверждение',
        body: message,
        onClose: () => done(false),
        actions: [
          { label: 'Отмена', kind: 'default', onClick: () => done(false) },
          { label: 'Подтвердить', kind: opts.danger ? 'danger' : 'primary', onClick: () => done(true) },
        ],
      });
    });
  }

  /**
   * Удобный prompt поверх showModal.
   * @param {string} message текст.
   * @param {{ defaultValue?: string }} [options]
   * @returns {Promise<string|null>} введённая строка или null при отмене.
   */
  function showPrompt(message, options) {
    const opts = options || {};
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      const label = document.createElement('p');
      label.className = 'ow-prompt-label';
      label.textContent = String(message);
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'ow-input';
      input.value = opts.defaultValue || '';
      wrap.appendChild(label);
      wrap.appendChild(input);

      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        resolve(value);
      };

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(input.value);
        }
      });

      showModal({
        title: 'Ввод',
        body: wrap,
        onClose: () => finish(null), // Esc/оверлей — как отмена
        actions: [
          { label: 'Отмена', kind: 'default', onClick: () => finish(null) },
          { label: 'ОК', kind: 'primary', onClick: () => finish(input.value) },
        ],
      });
      input.focus();
      input.select();
    });
  }

  /* ---------- Контекстное меню ---------- */

  let activeMenu = null;

  /** Закрыть активное контекстное меню, если есть. */
  function closeContextMenu() {
    if (!activeMenu) return;
    document.removeEventListener('keydown', onMenuKeyDown, true);
    document.removeEventListener('mousedown', onMenuOutside, true);
    window.removeEventListener('blur', closeContextMenu);
    activeMenu.parentNode.removeChild(activeMenu);
    activeMenu = null;
  }

  const onMenuKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeContextMenu();
    }
  };
  const onMenuOutside = (e) => {
    if (activeMenu && !activeMenu.contains(e.target)) closeContextMenu();
  };

  /**
   * Показать контекстное меню.
   * @param {number} x координата.
   * @param {number} y координата.
   * @param {Array<{ label: string, icon?: string, shortcut?: string, onClick?: Function, disabled?: boolean } | 'separator'>} items
   * @returns {Function} закрыть меню.
   */
  function contextMenu(x, y, items) {
    closeContextMenu();

    const menu = document.createElement('div');
    menu.className = 'ow-menu';
    menu.setAttribute('role', 'menu');

    items.forEach((item) => {
      if (item === 'separator') {
        const sep = document.createElement('div');
        sep.className = 'ow-menu-separator';
        menu.appendChild(sep);
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ow-menu-item';
      btn.setAttribute('role', 'menuitem');
      btn.disabled = Boolean(item.disabled);
      if (item.icon) {
        const icon = document.createElement('span');
        icon.className = 'ow-menu-icon';
        icon.textContent = item.icon;
        btn.appendChild(icon);
      }
      const label = document.createElement('span');
      label.className = 'ow-menu-label';
      label.textContent = String(item.label);
      btn.appendChild(label);
      if (item.shortcut) {
        const shortcut = document.createElement('span');
        shortcut.className = 'ow-menu-shortcut';
        shortcut.textContent = String(item.shortcut);
        btn.appendChild(shortcut);
      }
      if (!item.disabled && typeof item.onClick === 'function') {
        btn.addEventListener('click', () => {
          closeContextMenu();
          item.onClick();
        });
      }
      menu.appendChild(btn);
    });

    document.body.appendChild(menu);
    activeMenu = menu;

    // Позиционирование с учётом краёв вьюпорта.
    const rect = menu.getBoundingClientRect();
    const pad = 8;
    const left = OW.core.clamp(x, pad, Math.max(pad, window.innerWidth - rect.width - pad));
    const top = OW.core.clamp(y, pad, Math.max(pad, window.innerHeight - rect.height - pad));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    document.addEventListener('keydown', onMenuKeyDown, true);
    document.addEventListener('mousedown', onMenuOutside, true);
    window.addEventListener('blur', closeContextMenu);

    // Scroll любого элемента закрывает меню.
    const onScroll = () => {
      window.removeEventListener('scroll', onScroll, true);
      closeContextMenu();
    };
    window.addEventListener('scroll', onScroll, true);

    return closeContextMenu;
  }

  /* ---------- Тулбар ---------- */

  /**
   * Декларативный тулбар.
   * @param {HTMLElement} container контейнер.
   * @param {Array<Array<{ icon?: string, label?: string, title?: string, onClick?: Function, active?: boolean, disabled?: boolean, shortcut?: string }>>} groups группы кнопок.
   * @returns {{ setActive: Function, setDisabled: Function }} API тулбара.
   */
  function toolbar(container, groups) {
    container.classList.add('ow-toolbar');
    container.setAttribute('role', 'toolbar');
    const flat = [];

    groups.forEach((group, groupIndex) => {
      if (groupIndex > 0) {
        const sep = document.createElement('div');
        sep.className = 'ow-toolbar-separator';
        container.appendChild(sep);
      }
      group.forEach((def) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ow-toolbar-btn';
        if (def.active) btn.classList.add('is-active');
        btn.disabled = Boolean(def.disabled);
        const tooltip = [def.title, def.shortcut].filter(Boolean).join(' ');
        if (tooltip) btn.title = tooltip;
        if (def.icon) {
          const icon = document.createElement('span');
          icon.className = 'ow-toolbar-icon';
		        if (def.icon) {
          const icon = document.createElement('span');
          icon.className = 'ow-toolbar-icon';
          icon.textContent = def.icon;
          btn.appendChild(icon);
        }
        if (def.label) {
          const label = document.createElement('span');
          label.className = 'ow-toolbar-label';
          label.textContent = String(def.label);
          btn.appendChild(label);
        }
        if (!def.disabled && typeof def.onClick === 'function') {
          btn.addEventListener('click', (e) => def.onClick(e));
        }
        container.appendChild(btn);
        flat.push({ btn, def });
      }});
    });

    /**
     * Переключить активность кнопок по индексам (плоским).
     * @param {number[]} indexes плоские индексы кнопок.
     * @param {boolean} [value=true]
     */
    function setActive(indexes, value) {
      (indexes || []).forEach((i) => {
        const entry = flat[i];
        if (entry) entry.btn.classList.toggle('is-active', value !== false);
      });
    }

    /**
     * Задизейблить/раздизейблить кнопки по индексам.
     */
    function setDisabled(indexes, value) {
      (indexes || []).forEach((i) => {
        const entry = flat[i];
        if (entry) entry.btn.disabled = value !== false;
      });
    }

    return { setActive, setDisabled };
  }

  /* ---------- Хоткеи ---------- */

  /**
   * Нормализовать строку комбо в канонический вид.
   * 'ctrl+shift+p' → 'Mod+Shift+P', 'Mod+S' → 'Mod+S' (Ctrl и Cmd схлопываются в Mod).
   */
  function normalizeCombo(combo) {
    const parts = String(combo).split('+').map((p) => p.trim());
    const key = parts[parts.length - 1];
    const mods = new Set(parts.slice(0, -1).map((m) => m.toLowerCase()));
    const order = ['Mod', 'Alt', 'Shift'];
    const normMods = order.filter((m) =>
      m === 'Mod' ? (mods.has('mod') || mods.has('ctrl') || mods.has('cmd')) : mods.has(m.toLowerCase())
    );
    return normMods.concat(key.length === 1 ? key.toUpperCase() : key).join('+');
  }

  /**
   * Зарегистрировать хоткей.
   * Форматы: 'Ctrl+S', 'Ctrl+Shift+P', 'F5', 'Mod+S' (= Ctrl или Cmd на macOS).
   * Не срабатывает, когда фокус в input/textarea/contenteditable,
   * если явно не передано { allowInInputs: true }.
   * @param {string} combo комбинация.
   * @param {Function} handler обработчик (KeyboardEvent).
   * @param {{ scope?: HTMLElement|Document, allowInInputs?: boolean }} [options]
   * @returns {Function} функция отписки.
   */
  function registerShortcut(combo, handler, options) {
    const opts = options || {};
    const scope = opts.scope || document;
    const target = normalizeCombo(combo);

    const onKeyDown = (e) => {
      const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      const parts = [];
      if (e.ctrlKey || e.metaKey) parts.push('Mod');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      const pressed = parts.concat(key).join('+');

      if (pressed !== target) return;

      const el = e.target;
      const inInput =
        el instanceof HTMLElement &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
         el.tagName === 'SELECT' || el.isContentEditable);
      if (inInput && !opts.allowInInputs) return;

      e.preventDefault();
      try {
        handler(e);
      } catch (err) {
        console.error('[OW.ui] Ошибка в обработчике хоткея', combo, err);
      }
    };

    scope.addEventListener('keydown', onKeyDown);
    return () => scope.removeEventListener('keydown', onKeyDown);
  }

  OW.ui = {
    toast, showModal, showConfirm, showPrompt, contextMenu, toolbar,
    registerShortcut, getTheme, setTheme,
  };
})();