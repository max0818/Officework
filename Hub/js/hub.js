(function (O) {
  const dom = O.dom;

  function updateThemeIcon() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const mode = O.theme.get();
    btn.innerHTML = O.icons[mode];
    btn.title = O.i18n.t('theme.' + mode);
  }

  function render() {
    // Inject icons into placeholders
    dom.qsa('[data-icon]').forEach(function (el) {
      el.innerHTML = O.icons[el.getAttribute('data-icon')] || '';
    });
    O.i18n.apply();
    updateThemeIcon();
  }

  function buildSettingsContent() {
    const root = dom.el('div');

    // Theme section
    const themeSec = dom.el('div', { className: 'settings-section' }, [
      dom.el('h3', {
        className: 'settings-section-title',
        textContent: O.i18n.t('settings.theme')
      }),
      dom.el('div', { className: 'radio-cards' },
        ['auto', 'light', 'dark'].map(function (mode) {
          return dom.el('button', {
            className: 'radio-card' + (O.theme.get() === mode ? ' active' : ''),
            'data-theme-mode': mode,
            onclick: function () {
              O.theme.set(mode);
              dom.qsa('[data-theme-mode]', root).forEach(function (c) {
                c.classList.toggle('active', c.getAttribute('data-theme-mode') === mode);
              });
              updateThemeIcon();
            }
          }, [
            dom.el('span', { className: 'radio-card-icon', innerHTML: O.icons[mode] }),
            dom.el('span', {
              className: 'radio-card-label',
              textContent: O.i18n.t('theme.' + mode)
            })
          ]);
        })
      )
    ]);

    // Language section
    const langSec = dom.el('div', { className: 'settings-section' }, [
      dom.el('h3', {
        className: 'settings-section-title',
        textContent: O.i18n.t('settings.lang')
      }),
      dom.el('div', { className: 'radio-cards' },
        ['ru', 'en'].map(function (lang) {
          return dom.el('button', {
            className: 'radio-card' + (O.i18n.lang === lang ? ' active' : ''),
            'data-lang': lang,
            onclick: function () {
              O.i18n.setLang(lang);
              dom.qsa('[data-lang]', root).forEach(function (c) {
                c.classList.toggle('active', c.getAttribute('data-lang') === lang);
              });
              // Re-apply translations inside modal too
              O.i18n.apply(root);
              updateThemeIcon();
            }
          }, [
            dom.el('span', {
              className: 'radio-card-label',
              textContent: O.i18n.t('lang.' + lang)
            })
          ]);
        })
      )
    ]);

    root.appendChild(themeSec);
    root.appendChild(langSec);
    return root;
  }

  function openSettings() {
    const content = buildSettingsContent();
    O.ui.modal({
      title: O.i18n.t('settings.title'),
      content: content
    });
  }

  function init() {
    O.theme.init();
    render();

    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        O.theme.cycle();
        updateThemeIcon();
      });
    }

    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.innerHTML = O.icons.settings;
      settingsBtn.addEventListener('click', openSettings);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.Officework = window.Officework || {});