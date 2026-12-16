(function (O) {
  const dict = {
    ru: {
      'hub.subtitle': 'Набор инструментов для офисных задач',
      'hub.doc': 'Документы',
      'hub.doc.desc': 'Текстовые документы с форматированием и изображениями',
      'hub.table': 'Таблицы',
      'hub.table.desc': 'Работа с табличными данными',
      'hub.slide': 'Презентации',
      'hub.slide.desc': 'Создание слайдов с элементами и изображениями',

      'theme.auto': 'Авто', 'theme.light': 'Светлая', 'theme.dark': 'Тёмная',
      'lang.ru': 'Русский', 'lang.en': 'English',
      'settings.title': 'Настройки', 'settings.theme': 'Тема', 'settings.lang': 'Язык',
      'common.back': 'Назад',

      'tool.doc': 'DocConst', 'tool.table': 'TableConst', 'tool.slide': 'SlideConst',

      'action.import': 'Импорт', 'action.export': 'Экспорт',
      'action.create': 'Создать', 'action.toList': 'К списку',
      'action.open': 'Открыть', 'action.rename': 'Переименовать',
      'action.duplicate': 'Дублировать', 'action.move': 'Переместить',
      'action.delete': 'Удалить', 'action.cancel': 'Отмена', 'action.confirm': 'OK',

      'search.placeholder': 'Поиск…',
      'search.byName': 'По имени', 'search.byContent': 'По содержимому',

      'sort.byDate': 'По дате', 'sort.byName': 'По имени', 'sort.bySize': 'По размеру',

      'sidebar.all': 'Все файлы',
      'sidebar.folders': 'Папки',
      'sidebar.noFolder': 'Без папки',
      'sidebar.tags': 'Теги',
      'sidebar.newFolder': 'Новая папка',
      'sidebar.renameFolder': 'Переименовать папку',
      'sidebar.folderName': 'Название',
      'sidebar.folderPlaceholder': 'Например, Работа',
      'sidebar.deleteFolderTitle': 'Удалить папку?',
      'sidebar.deleteFolderMessage': 'Файлы внутри неё останутся без папки.',

      'empty.title': 'Файлов пока нет',
      'empty.hint': 'Нажмите «Создать», чтобы начать',
      'empty.noResults': 'Ничего не найдено',
      'empty.noResultsHint': 'Попробуйте изменить запрос',

      'editor.untitled': 'Без названия',
      'editor.namePlaceholder': 'Название файла',
      'editor.newFile': 'Новый файл',
      'editor.saving': 'Сохранение…',
      'editor.saved': 'Сохранено',
      'editor.error': 'Ошибка сохранения',

      'toast.imported': 'Файл импортирован',
      'toast.deleted': 'Файл удалён',
      'toast.duplicated': 'Файл продублирован',
      'toast.importError': 'Не удалось импортировать файл',
      'toast.wrongFormat': 'Неверный формат файла',
      'toast.unsupportedVersion': 'Неподдерживаемая версия',
      'toast.notFound': 'Файл не найден',
      'toast.openForExport': 'Откройте файл для экспорта',

      'file.renameTitle': 'Переименовать',
      'file.duplicate': 'Файл продублирован',
      'file.deleteTitle': 'Удалить файл?',
      'file.deleteMessage': 'Файл «{name}» будет удалён без возможности восстановления.',
      'file.moveTitle': 'Переместить файл',
      'file.moveLabel': 'Выберите папку',
      'file.moveNoFolder': 'Без папки'
    },
    en: {
      'hub.subtitle': 'A toolkit for office tasks',
      'hub.doc': 'Documents',
      'hub.doc.desc': 'Text documents with formatting and images',
      'hub.table': 'Spreadsheets',
      'hub.table.desc': 'Work with tabular data',
      'hub.slide': 'Presentations',
      'hub.slide.desc': 'Create slides with elements and images',

      'theme.auto': 'Auto', 'theme.light': 'Light', 'theme.dark': 'Dark',
      'lang.ru': 'Русский', 'lang.en': 'English',
      'settings.title': 'Settings', 'settings.theme': 'Theme', 'settings.lang': 'Language',
      'common.back': 'Back',

      'tool.doc': 'DocConst', 'tool.table': 'TableConst', 'tool.slide': 'SlideConst',

      'action.import': 'Import', 'action.export': 'Export',
      'action.create': 'Create', 'action.toList': 'To list',
      'action.open': 'Open', 'action.rename': 'Rename',
      'action.duplicate': 'Duplicate', 'action.move': 'Move',
      'action.delete': 'Delete', 'action.cancel': 'Cancel', 'action.confirm': 'OK',

      'search.placeholder': 'Search…',
      'search.byName': 'By name', 'search.byContent': 'By content',

      'sort.byDate': 'By date', 'sort.byName': 'By name', 'sort.bySize': 'By size',

      'sidebar.all': 'All files',
      'sidebar.folders': 'Folders',
      'sidebar.noFolder': 'No folder',
      'sidebar.tags': 'Tags',
      'sidebar.newFolder': 'New folder',
      'sidebar.renameFolder': 'Rename folder',
      'sidebar.folderName': 'Name',
      'sidebar.folderPlaceholder': 'For example, Work',
      'sidebar.deleteFolderTitle': 'Delete folder?',
      'sidebar.deleteFolderMessage': 'Files inside will stay without a folder.',

      'empty.title': 'No files yet',
      'empty.hint': 'Click "Create" to get started',
      'empty.noResults': 'Nothing found',
      'empty.noResultsHint': 'Try changing the query',

      'editor.untitled': 'Untitled',
      'editor.namePlaceholder': 'File name',
      'editor.newFile': 'New file',
      'editor.saving': 'Saving…',
      'editor.saved': 'Saved',
      'editor.error': 'Save error',

      'toast.imported': 'File imported',
      'toast.deleted': 'File deleted',
      'toast.duplicated': 'File duplicated',
      'toast.importError': 'Failed to import file',
      'toast.wrongFormat': 'Wrong file format',
      'toast.unsupportedVersion': 'Unsupported version',
      'toast.notFound': 'File not found',
      'toast.openForExport': 'Open a file to export',

      'file.renameTitle': 'Rename',
      'file.duplicate': 'File duplicated',
      'file.deleteTitle': 'Delete file?',
      'file.deleteMessage': 'File "{name}" will be permanently deleted.',
      'file.moveTitle': 'Move file',
      'file.moveLabel': 'Choose a folder',
      'file.moveNoFolder': 'No folder'
    }
  };

  O.i18n = {
    get lang() {
      const l = O.settings.get('lang', 'ru');
      return dict[l] ? l : 'ru';
    },
    setLang: function (lang) {
      if (!dict[lang]) lang = 'ru';
      O.settings.set('lang', lang);
      document.documentElement.setAttribute('lang', lang);
      this.apply();
    },
    t: function (key, params) {
      const d = dict[this.lang];
      let text = (d && d[key]) || (dict.ru[key]) || key;
      if (params) {
        for (const k in params) text = text.split('{' + k + '}').join(params[k]);
      }
      return text;
    },
    apply: function (root) {
      root = root || document;
      const d = dict[this.lang];
      O.dom.qsa('[data-i18n]', root).forEach(function (el) {
        const key = el.getAttribute('data-i18n');
        if (d[key]) el.textContent = d[key];
      });
      O.dom.qsa('[data-i18n-title]', root).forEach(function (el) {
        const key = el.getAttribute('data-i18n-title');
        if (d[key]) el.title = d[key];
      });
      O.dom.qsa('[data-i18n-placeholder]', root).forEach(function (el) {
        const key = el.getAttribute('data-i18n-placeholder');
        if (d[key]) el.placeholder = d[key];
      });
    }
  };
})(window.Officework = window.Officework || {});