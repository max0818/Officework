(function (O) {
  function init() {
    O.ToolShell.init({
      type: 'slide',
      format: O.formats.slide,
      editor: O.editors.slide
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.Officework = window.Officework || {});