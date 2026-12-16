(function (O) {
  function init() {
    O.ToolShell.init({
      type: 'doc',
      format: O.formats.doc,
      editor: O.editors.doc
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.Officework = window.Officework || {});