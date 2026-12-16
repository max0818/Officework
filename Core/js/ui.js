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
})(window.Officework = window.Officework || {});