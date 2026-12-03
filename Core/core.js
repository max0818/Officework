/*!
 * Officework — Core / core.js
 * Базовые утилиты: DOM-алиасы, ID, debounce/throttle, глубокое клонирование,
 * валидация, форматирование, типизированная шина событий.
 * IIFE, экспортирует window.OW.core. Никаких внешних зависимостей.
 */
(function () {
  'use strict';

  const OW = (window.OW = window.OW || {});

  /** Алиас на document.querySelector. */
  const $ = (selector, root) => (root || document).querySelector(selector);

  /** Алиас на document.querySelectorAll (возвращает Array). */
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  /**
   * Генерация уникального ID.
   * @returns {string} UUIDv4 (crypto.randomUUID) или фолбэк на временную метку + Math.random.
   */
  function uid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  /**
   * Debounce: откладывает вызов fn до прошествия ms тишины.
   * @returns {Function} обёртка с методом .cancel().
   */
  function debounce(fn, ms) {
    let timer = null;
    const wrapped = (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; fn(...args); }, ms);
    };
    wrapped.cancel = () => { clearTimeout(timer); timer = null; };
    return wrapped;
  }

  /**
   * Throttle: гарантирует не чаще одного вызова fn за ms.
   * @returns {Function} обёртка с методом .cancel().
   */
  function throttle(fn, ms) {
    let timer = null;
    const wrapped = (...args) => {
      if (timer !== null) return;
      fn(...args);
      timer = setTimeout(() => { timer = null; }, ms);
    };
    wrapped.cancel = () => { clearTimeout(timer); timer = null; };
    return wrapped;
  }

  /**
   * Безопасное глубокое клонирование структур данных.
   * structuredClone с фолбэком на JSON (теряет функции/даты как строки — только для чистых данных).
   * @param {*} obj исходное значение.
   * @returns {*} глубокая копия.
   */
  function deepClone(obj) {
    if (typeof structuredClone === 'function') {
      try { return structuredClone(obj); } catch (err) { console.warn('[OW.core] structuredClone failed, fallback to JSON', err); }
    }
    return JSON.parse(JSON.stringify(obj));
  }

  /** Проверка, что значение — обычный объект (не null, не массив, не класс). */
  const isPlainObject = (v) =>
    typeof v === 'object' && v !== null && !Array.isArray(v) && (v.constructor === Object || Object.getPrototypeOf(v) === null);

  /** Ограничение числа диапазоном [min, max]. */
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  /**
   * Человекочитаемая дата/время.
   * @param {number} ts миллисекунды (Date.now()).
   * @param {string} [locale='ru-RU'] локаль.
   * @returns {string} «03.12.2026, 14:35».
   */
  function formatDate(ts, locale) {
    const date = new Date(ts);
    if (Number.isNaN(date.getTime())) return '';
    const loc = locale || 'ru-RU';
    const d = date.toLocaleDateString(loc);
    const t = date.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
    return `${d}, ${t}`;
  }

  /**
   * Экранирование HTML-спецсимволов (для тех редких случаев, где textContent невозможен,
   * например значения атрибутов). В UI-компонентах используйте textContent.
   * @param {string} str исходная строка.
   * @returns {string} безопасная строка.
   */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  }

  /**
   * Типизированная шина событий с namespace через двоеточие ('file:saved').
   * Ошибка в одном обработчике не прерывает остальных.
   */
  const events = (() => {
    /** @type {Map<string, Set<Function>>} */
    const listeners = new Map();

    /**
     * Подписка на событие.
     * @param {string} event имя события.
     * @param {Function} handler обработчик (payload) => void.
     */
    function on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(handler);
    }

    /**
     * Отписка.
     * @param {string} event имя события.
     * @param {Function} handler тот же обработчик.
     */
    function off(event, handler) {
      const set = listeners.get(event);
      if (set) set.delete(handler);
    }

    /**
     * Эмит события. Все ошибки обработчиков логируются и не ломают остальных.
     * @param {string} event имя события.
     * @param {*} payload произвольные данные.
     */
    function emit(event, payload) {
      const set = listeners.get(event);
      if (!set || set.size === 0) return;
      for (const handler of Array.from(set)) {
        try {
          handler(payload);
        } catch (err) {
          console.error(`[OW.core] Ошибка в обработчике события "${event}":`, err);
        }
      }
    }

    return { on, off, emit };
  })();

  OW.core = { $, $$, uid, debounce, throttle, deepClone, isPlainObject, clamp, formatDate, escapeHtml, on: events.on, off: events.off, emit: events.emit };
})();