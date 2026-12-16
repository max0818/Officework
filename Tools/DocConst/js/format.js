(function (O) {
  O.formats = O.formats || {};
  O.formats.doc = {
    name: 'dcow',
    ext: '.dcow',
    version: 1,
    createEmpty: function () {
      return { text: '' };
    },
    searchContent: function (content, query) {
      return ((content && content.text) || '').toLowerCase().indexOf(query) !== -1;
    }
  };
})(window.Officework = window.Officework || {});