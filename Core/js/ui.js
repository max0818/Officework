(function (O) {
  const UI = {};

  UI.modal = function (opts) {
    const overlay = O.dom.el('div', { className: 'modal-overlay' });
    const modal = O.dom.el('div', { className: 'modal' });

    const header = O.dom.el('div', { className: 'modal-header' }, [
      O.dom.el('h2', { className: 'modal-title', textContent: opts.title || '' }),
      O.dom.el('button', {
        className: 'icon-btn modal-close',
        innerHTML: O.icons.close,
        onclick: close
      })
    ]);

    const body = O.dom.el('div', { className: 'modal-body' });
    if (opts.content) body.appendChild(opts.content);

    modal.appendChild(header);
    modal.appendChild(body);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    }

    function onKey(e) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });

    return { close: close, modal: modal };
  };

  UI.toast = function (message, type) {
    const toast = O.dom.el('div', {
      className: 'toast' + (type ? ' toast-' + type : ''),
      textContent: message
    });
    document.body.appendChild(toast);
    requestAnimationFrame(function () { toast.classList.add('toast-show'); });
    setTimeout(function () {
      toast.classList.remove('toast-show');
      setTimeout(function () { toast.remove(); }, 300);
    }, 2400);
  };

  O.ui = UI;

  UI.confirm = function (opts) {
    return new Promise(function (resolve) {
      let resolved = false;
      function finish(v) {
        if (resolved) return;
        resolved = true;
        modal.close();
        resolve(v);
      }

      const content = O.dom.el('div', {}, [
        O.dom.el('p', { textContent: opts.message || '' }),
        O.dom.el('div', {
          style: { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '20px' }
        }, [
          O.dom.el('button', {
            className: 'btn btn-secondary',
            textContent: opts.cancelText || 'Отмена',
            onclick: function () { finish(false); }
          }),
          O.dom.el('button', {
            className: 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary'),
            textContent: opts.confirmText || 'OK',
            onclick: function () { finish(true); }
          })
        ])
      ]);

      const modal = UI.modal({
        title: opts.title || '',
        content: content,
        onClose: function () { finish(false); }
      });
    });
  };

  UI.prompt = function (opts) {
    return new Promise(function (resolve) {
      let resolved = false;
      function finish(v) {
        if (resolved) return;
        resolved = true;
        modal.close();
        resolve(v);
      }

      const input = O.dom.el('input', {
        type: 'text',
        className: 'input',
        value: opts.value || '',
        placeholder: opts.placeholder || ''
      });

      const content = O.dom.el('div', {}, [
        opts.label ? O.dom.el('label', { className: 'input-label', textContent: opts.label }) : null,
        input,
        O.dom.el('div', {
          style: { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '20px' }
        }, [
          O.dom.el('button', {
            className: 'btn btn-secondary',
            textContent: opts.cancelText || 'Отмена',
            onclick: function () { finish(null); }
          }),
          O.dom.el('button', {
            className: 'btn btn-primary',
            textContent: opts.confirmText || 'OK',
            onclick: function () { finish(input.value.trim()); }
          })
        ])
      ]);

      const modal = UI.modal({
        title: opts.title || '',
        content: content,
        onClose: function () { finish(null); }
      });

      setTimeout(function () { input.focus(); input.select(); }, 30);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') finish(input.value.trim());
      });
    });
  };

  UI.contextMenu = function (x, y, items) {
    document.querySelectorAll('.context-menu').forEach(function (m) { m.remove(); });
    const menu = O.dom.el('div', { className: 'context-menu' });
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    items.forEach(function (item) {
      if (item.separator) {
        menu.appendChild(O.dom.el('div', { className: 'context-menu-separator' }));
        return;
      }
      menu.appendChild(O.dom.el('button', {
        className: 'context-menu-item' + (item.danger ? ' context-menu-item-danger' : ''),
        textContent: item.label,
        onclick: function () {
          menu.remove();
          if (item.onClick) item.onClick();
        }
      }));
    });

    document.body.appendChild(menu);

    // Не даём меню выйти за границы экрана
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) menu.style.left = (window.innerWidth - rect.width - 8) + 'px';
    if (rect.bottom > window.innerHeight) menu.style.top = (window.innerHeight - rect.height - 8) + 'px';

    function outside(e) {
      if (!menu.contains(e.target)) {
        menu.remove();
        document.removeEventListener('mousedown', outside);
        document.removeEventListener('contextmenu', outside);
      }
    }
    setTimeout(function () {
      document.addEventListener('mousedown', outside);
      document.addEventListener('contextmenu', outside);
    }, 0);

    return menu;
  };
})(window.Officework = window.Officework || {});