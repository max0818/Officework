(function (O) {
  O.media = {
    fileToBase64: function (file) {
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () {
          const url = reader.result;
          const comma = url.indexOf(',');
          resolve(url.slice(comma + 1));
        };
        reader.onerror = function () { reject(reader.error); };
        reader.readAsDataURL(file);
      });
    },

    base64ToDataURL: function (mime, data) {
      return 'data:' + mime + ';base64,' + data;
    },

    validateImage: function (file, maxBytes) {
      maxBytes = maxBytes || 5 * 1024 * 1024;
      if (!file.type || !file.type.startsWith('image/')) {
        return { ok: false, error: 'not-image' };
      }
      if (file.size > maxBytes) {
        return { ok: false, error: 'too-large' };
      }
      return { ok: true };
    },

    readImage: function (file, maxBytes) {
      const check = this.validateImage(file, maxBytes);
      if (!check.ok) return Promise.reject(new Error(check.error));
      return this.fileToBase64(file).then(function (data) {
        return { mime: file.type, data: data };
      });
    }
  };
})(window.Officework = window.Officework || {});