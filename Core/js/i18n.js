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

      'theme.auto': 'Авто',
      'theme.light': 'Светлая',
      'theme.dark': 'Тёмная',

      'lang.ru': 'Русский',
      'lang.en': 'English',

      'settings.title': 'Настройки',
      'settings.theme': 'Тема',
      'settings.lang': 'Язык',
      'settings.close': 'Закрыть',

      'common.back': 'Назад'
    },
    en: {
      'hub.subtitle': 'A toolkit for office tasks',
      'hub.doc': 'Documents',
      'hub.doc.desc': 'Text documents with formatting and images',
      'hub.table': 'Spreadsheets',
      'hub.table.desc': 'Work with tabular data',
      'hub.slide': 'Presentations',
      'hub.slide.desc': 'Create slides with elements and images',

      'theme.auto': 'Auto',
      'theme.light': 'Light',
      'theme.dark': 'Dark',

      'lang.ru': 'Русский',
      'lang.en': 'English',

      'settings.title': 'Settings',
      'settings.theme': 'Theme',
      'settings.lang': 'Language',
      'settings.close': 'Close',

      'common.back': 'Back'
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
        for (const k in params) {
          text = text.split('{' + k + '}').join(params[k]);
        }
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
    }
  };
})(window.Officework = window.Officework || {});