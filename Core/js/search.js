(function (O) {
  O.search = {
    filter: function (files, query, mode, format) {
      query = (query || '').trim().toLowerCase();
      if (!query) return files;

      if (mode === 'content' && format && format.searchContent) {
        return files.filter(function (f) {
          if ((f.name || '').toLowerCase().indexOf(query) !== -1) return true;
          try { return format.searchContent(f.content, query); }
          catch (e) { return false; }
        });
      }

      return files.filter(function (f) {
        return (f.name || '').toLowerCase().indexOf(query) !== -1;
      });
    },

    sort: function (files, by, order) {
      const dir = order === 'asc' ? 1 : -1;
      return files.slice().sort(function (a, b) {
        if (by === 'name') {
          return (a.name || '').toLowerCase()
            .localeCompare((b.name || '').toLowerCase(), undefined, { numeric: true }) * dir;
        }
        const av = a[by] || 0;
        const bv = b[by] || 0;
        if (av < bv) return -dir;
        if (av > bv) return dir;
        return 0;
      });
    }
  };
})(window.Officework = window.Officework || {});