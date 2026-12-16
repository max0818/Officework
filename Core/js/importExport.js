(function (O) {
  O.ie = {
    exportFile: function (file, format) {
      const envelope = {
        format: format.name,
        version: format.version || 1,
        meta: {
          name: file.name,
          createdAt: file.createdAt,
          updatedAt: file.updatedAt
        },
        content: file.content
      };
      const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (file.name || 'file') + format.ext;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    },

    pickFile: function (accept) {
      return new Promise(function (resolve) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept || '';
        input.onchange = function () {
          resolve((input.files && input.files[0]) || null);
        };
        input.click();
      });
    },

    importFile: function (file, format) {
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () {
          let parsed;
          try { parsed = JSON.parse(reader.result); }
          catch (e) { return reject(new Error('invalid-json')); }

          if (parsed.format !== format.name) {
            return reject(new Error('wrong-format'));
          }
          if ((parsed.version || 1) > (format.version || 1)) {
            return reject(new Error('unsupported-version'));
          }
          resolve({
            name: (parsed.meta && parsed.meta.name) || file.name.replace(/\.[^.]+$/, ''),
            content: parsed.content || {}
          });
        };
        reader.onerror = function () { reject(reader.error); };
        reader.readAsText(file);
      });
    }
  };
})(window.Officework = window.Officework || {});