(function (O) {
  const MODES = ['auto', 'light', 'dark'];
  const media = window.matchMedia('(prefers-color-scheme: dark)');

  function resolve(mode) {
    if (mode === 'auto') return media.matches ? 'dark' : 'light';
    return mode;
  }

  function apply() {
    const mode = O.theme.get();
    document.documentElement.setAttribute('data-theme', resolve(mode));
    document.documentElement.setAttribute('data-theme-mode', mode);
  }

  O.theme = {
    get: function () {
      const mode = O.settings.get('theme', 'auto');
      return MODES.indexOf(mode) !== -1 ? mode : 'auto';
    },
    set: function (mode) {
      if (MODES.indexOf(mode) === -1) mode = 'auto';
      O.settings.set('theme', mode);
      apply();
    },
    cycle: function () {
      const order = ['auto', 'light', 'dark'];
      const cur = this.get();
      this.set(order[(order.indexOf(cur) + 1) % order.length]);
      return this.get();
    },
    apply: apply,
    init: function () {
      apply();
      media.addEventListener('change', function () {
        if (O.theme.get() === 'auto') apply();
      });
    }
  };
})(window.Officework = window.Officework || {});