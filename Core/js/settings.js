(function (O) {
  const PREFIX = 'ow:';

  O.settings = {
    get: function (key, defaultValue) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw === null ? defaultValue : JSON.parse(raw);
      } catch (e) {
        return defaultValue;
      }
    },
    set: function (key, value) {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
      } catch (e) { /* ignore quota errors */ }
    },
    remove: function (key) {
      try { localStorage.removeItem(PREFIX + key); } catch (e) {}
    }
  };
})(window.Officework = window.Officework || {});