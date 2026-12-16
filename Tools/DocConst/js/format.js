(function (O) {
  O.formats = O.formats || {};

  O.formats.doc = {
    name: 'dcow',
    ext: '.dcow',
    version: 1,

    createEmpty: function () {
      return { html: '' };
    },

    searchContent: function (content, query) {
      let text = (content && content.html) || '';
      // Убираем data-URL картинок — там base64-шум
      text = text.replace(/data:[^"'\s)]+/g, ' ');
      // Снимаем теги
      text = text.replace(/<[^>]+>/g, ' ');
      // Декодируем основные HTML-сущности
      text = text
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"');
      return text.toLowerCase().indexOf(query) !== -1;
    }
  };
})(window.Officework = window.Officework || {});