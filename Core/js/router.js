(function (O) {
  let handler = null;

  O.router = {
    parse: function () {
      const hash = location.hash.replace(/^#/, '') || '/';
      return hash.split('/').filter(Boolean);
    },
    navigate: function (path) {
      const norm = path.startsWith('/') ? path : '/' + path;
      if (location.hash === '#' + norm) {
        this._dispatch();
      } else {
        location.hash = norm;
      }
    },
    onChange: function (fn) {
      handler = fn;
    },
    _dispatch: function () {
      if (handler) handler(this.parse());
    },
    init: function () {
      window.addEventListener('hashchange', this._dispatch.bind(this));
    }
  };
})(window.Officework = window.Officework || {});