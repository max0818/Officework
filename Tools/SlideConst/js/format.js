(function (O) {
  O.formats = O.formats || {};
  O.formats.slide = {
    name: 'scow',
    ext: '.scow',
    version: 1,
    createEmpty: function () {
      return { slides: [] };
    },
    searchContent: function (content, query) {
      return JSON.stringify(content || {}).toLowerCase().indexOf(query) !== -1;
    }
  };
})(window.Officework = window.Officework || {});