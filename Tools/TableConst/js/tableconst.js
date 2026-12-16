(function (O) {
  function init() {
    O.ToolShell.init({
      type: 'table',
      format: O.formats.table,
      editor: O.editors.table
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.Officework = window.Officework || {});