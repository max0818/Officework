(function (O) {
  O.formats = O.formats || {};

  function makeColumn() {
    return { id: O.dom.uid('c'), width: 120 };
  }
  function makeRow() {
    return { id: O.dom.uid('r'), cells: {} };
  }

  O.formats.table = {
    name: 'tcow',
    ext: '.tcow',
    version: 1,

    createEmpty: function () {
      return {
        columns: [makeColumn(), makeColumn(), makeColumn()],
        rows: [makeRow(), makeRow(), makeRow()]
      };
    },

    searchContent: function (content, query) {
      if (!content || !content.rows) return false;
      const q = query.toLowerCase();
      for (let i = 0; i < content.rows.length; i++) {
        const cells = content.rows[i].cells || {};
        for (const key in cells) {
          const v = cells[key];
          if (v && String(v).toLowerCase().indexOf(q) !== -1) return true;
        }
      }
      return false;
    }
  };
})(window.Officework = window.Officework || {});