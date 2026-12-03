/*!
 * Officework — Core / formats.js
 * Реестр форматов документов (.dcow / .tcow / .scow), валидация и миграции.
 * IIFE, экспортирует window.OW.formats.
 */
(function () {
  'use strict';

  const OW = window.OW;

  /**
   * Кастомная ошибка формата.
   * @param {string} code один из: NOT_JSON, UNKNOWN_FORMAT, FORMAT_MISMATCH, UNSUPPORTED_VERSION.
   * @param {string} message описание для пользователя.
   */
  class FormatError extends Error {
    constructor(code, message) {
      super(message);
      this.name = 'FormatError';
      this.code = code;
    }
  }

  /** @type {Map<string, { extension: string, mimeType: string, latestVersion: number, migrate?: Function }>} */
  const registry = new Map();

  /**
   * Регистрация формата.
   * @param {string} id идентификатор формата ('docconst').
   * @param {{ extension: string, mimeType: string, latestVersion: number, migrate?: Function }} def миграция опциональна, слот обязателен.
   */
  function registerFormat(id, def) {
    if (!id || typeof id !== 'string') throw new TypeError('registerFormat: id должен быть строкой.');
    registry.set(id, { migrate: null, ...def });
  }

  /**
   * Угадать id формата по расширению.
   * @param {string} ext расширение без точки ('dcow').
   * @returns {string|null} id формата или null.
   */
  function guessFormatByExtension(ext) {
    const clean = String(ext || '').replace(/^\./, '').toLowerCase();
    for (const [id, def] of registry) {
      if (def.extension === clean) return id;
    }
    return null;
  }

  /**
   * Список всех зарегистрированных форматов.
   * @returns {Array<{ id: string, extension: string, mimeType: string, latestVersion: number }>}
   */
  function listFormats() {
    return Array.from(registry, ([id, def]) => ({
      id,
      extension: def.extension,
      mimeType: def.mimeType,
      latestVersion: def.latestVersion,
    }));
  }

  /**
   * Распарсить текст файла в объект документа.
   * @param {string} text содержимое файла.
   * @param {string} extension расширение без точки.
   * @returns {{ id: string, version: number, meta: object, content: * }}
   * @throws {FormatError} NOT_JSON | UNKNOWN_FORMAT | FORMAT_MISMATCH | UNSUPPORTED_VERSION.
   */
  function parse(text, extension) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new FormatError('NOT_JSON', 'Файл повреждён: это не валидный JSON.');
    }

    if (!OW.core.isPlainObject(data)) {
      throw new FormatError('NOT_JSON', 'Файл повреждён: ожидался JSON-объект.');
    }

    const ext = String(extension || '').replace(/^\./, '').toLowerCase();
    const expectedId = guessFormatByExtension(ext);
    if (!expectedId) {
      throw new FormatError('UNKNOWN_FORMAT', `Формат ".${ext}" не поддерживается.`);
    }

    const formatId = data.format;
    if (typeof formatId !== 'string' || !registry.has(formatId)) {
      throw new FormatError('UNKNOWN_FORMAT', `Неизвестный формат документа "${String(formatId)}".`);
    }
    if (formatId !== expectedId) {
      throw new FormatError(
        'FORMAT_MISMATCH',
        `Расширение ".${ext}" не соответствует формату "${formatId}".`
      );
    }

    let version = data.version;
    if (typeof version !== 'number' || Number.isNaN(version)) {
      throw new FormatError('UNSUPPORTED_VERSION', 'В файле отсутствует корректный номер версии.');
    }

    const def = registry.get(formatId);
    if (version > def.latestVersion) {
      throw new FormatError(
        'UNSUPPORTED_VERSION',
        `Версия ${version} новее, чем поддерживает это приложение (${def.latestVersion}). Обновите Officework.`
      );
    }

    let content = data.content;
    let meta = OW.core.isPlainObject(data.meta) ? data.meta : {};

    // Прогоняем цепочку миграций: version → version+1 → … → latestVersion.
    while (version < def.latestVersion) {
      if (typeof def.migrate !== 'function') {
        throw new FormatError(
          'UNSUPPORTED_VERSION',
          `Нет миграции с версии ${version} на ${version + 1} для формата "${formatId}".`
        );
      }
      const migrated = def.migrate({ meta, content }, version);
      meta = OW.core.isPlainObject(migrated && migrated.meta) ? migrated.meta : meta;
      content = migrated ? migrated.content : content;
      version += 1;
    }

    return { id: formatId, version, meta, content };
  }

  /**
   * Сериализовать документ в строку файла (красивый отступ 2, финальный \n).
   * @param {{ id: string, meta?: object, content: * }} doc документ.
   * @returns {string} текст для сохранения.
   * @throws {FormatError} UNKNOWN_FORMAT, если id не зарегистрирован.
   */
  function serialize(doc) {
    const def = registry.get(doc.id);
    if (!def) {
      throw new FormatError('UNKNOWN_FORMAT', `Формат "${String(doc.id)}" не зарегистрирован.`);
    }
    const payload = {
      format: doc.id,
      version: def.latestVersion,
      meta: doc.meta || {},
      content: doc.content,
    };
    return JSON.stringify(payload, null, 2) + '\n';
  }

  // Базовые форматы Officework, версия 1.
  registerFormat('docconst', { extension: 'dcow', mimeType: 'application/json', latestVersion: 1 });
  registerFormat('tableconst', { extension: 'tcow', mimeType: 'application/json', latestVersion: 1 });
  registerFormat('slideconst', { extension: 'scow', mimeType: 'application/json', latestVersion: 1 });

  OW.formats = { FormatError, registerFormat, parse, serialize, guessFormatByExtension, listFormats };
})();