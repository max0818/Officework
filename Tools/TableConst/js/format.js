(function (O) {
  O.formats = O.formats || {};
  O.formats.table = {
    name: 'tcow',
    ext: '.tcow',
    version: 1,
    createEmpty: function () {
      return { columns: [], rows: [] };
    },
    searchContent: function (content, query) {
      return JSON.stringify(content || {}).toLowerCase().indexOf(query) !== -1;
    }
  };
})(window.Officework = window.Officework || {});