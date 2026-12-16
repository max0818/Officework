(function (O) {
  O.formats = O.formats || {};

  function makeSlide() {
    return {
      id: O.dom.uid('s'),
      background: '#ffffff',
      elements: []
    };
  }

  O.formats.slide = {
    name: 'scow',
    ext: '.scow',
    version: 1,

    createEmpty: function () {
      return { slides: [makeSlide()] };
    },

    searchContent: function (content, query) {
      if (!content || !content.slides) return false;
      const q = query.toLowerCase();
      for (let i = 0; i < content.slides.length; i++) {
        const slide = content.slides[i];
        if (!slide.elements) continue;
        for (let j = 0; j < slide.elements.length; j++) {
          const el = slide.elements[j];
          if (el.type === 'text' && el.text && el.text.toLowerCase().indexOf(q) !== -1) {
            return true;
          }
        }
      }
      return false;
    }
  };
})(window.Officework = window.Officework || {});