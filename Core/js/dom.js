(function (O) {
  const dom = {};

  dom.el = function (tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const key in attrs) {
        const val = attrs[key];
        if (val == null || val === false) continue;
        if (key === 'className') node.className = val;
        else if (key === 'innerHTML') node.innerHTML = val;
        else if (key === 'textContent') node.textContent = val;
        else if (key === 'style' && typeof val === 'object') Object.assign(node.style, val);
        else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else if (val === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, val);
        }
      }
    }
    if (children != null) {
      const list = Array.isArray(children) ? children : [children];
      for (const child of list) {
        if (child == null || child === false) continue;
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      }
    }
    return node;
  };

  dom.on = function (el, event, handler, opts) {
    el.addEventListener(event, handler, opts);
    return function () { el.removeEventListener(event, handler, opts); };
  };

  dom.qs = function (selector, root) {
    return (root || document).querySelector(selector);
  };

  dom.qsa = function (selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  };

  dom.debounce = function (fn, delay) {
    let timer;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, delay);
    };
  };

  dom.deepClone = function (obj) {
    return JSON.parse(JSON.stringify(obj));
  };

  dom.uid = function (prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  };

  O.dom = dom;
})(window.Officework = window.Officework || {});