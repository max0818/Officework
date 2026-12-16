(function (O) {
  const bindings = [];

  O.hotkeys = {
    register: function (combo, handler) {
      bindings.push({ combo: combo.toLowerCase(), handler: handler });
      return function () {
        const i = bindings.findIndex(function (b) { return b.handler === handler; });
        if (i !== -1) bindings.splice(i, 1);
      };
    },
    clear: function () { bindings.length = 0; },
    init: function () {
      document.addEventListener('keydown', function (e) {
        const parts = [];
        if (e.ctrlKey || e.metaKey) parts.push('ctrl');
        if (e.shiftKey) parts.push('shift');
        if (e.altKey) parts.push('alt');
        parts.push(e.key.toLowerCase());
        const combo = parts.join('+');

        // Идём с конца: последний зарегистрированный имеет приоритет
        for (let i = bindings.length - 1; i >= 0; i--) {
          if (bindings[i].combo === combo) {
            const res = bindings[i].handler(e);
            // Возврат false → разрешаем браузерное поведение по умолчанию
            if (res !== false) {
              e.preventDefault();
            }
            return;
          }
        }
      });
    }
  };
})(window.Officework = window.Officework || {});