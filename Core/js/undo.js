(function (O) {
  function UndoStack(limit) {
    this.limit = limit || 100;
    this.stack = [];
    this.index = -1;
  }

  UndoStack.prototype.push = function (snapshot) {
    // Обрезаем «будущее» после отката
    if (this.index < this.stack.length - 1) {
      this.stack = this.stack.slice(0, this.index + 1);
    }
    this.stack.push(snapshot);
    if (this.stack.length > this.limit) {
      this.stack.shift();
    }
    this.index = this.stack.length - 1;
  };

  UndoStack.prototype.undo = function () {
    if (this.index > 0) {
      this.index--;
      return this.stack[this.index];
    }
    return null;
  };

  UndoStack.prototype.redo = function () {
    if (this.index < this.stack.length - 1) {
      this.index++;
      return this.stack[this.index];
    }
    return null;
  };

  UndoStack.prototype.canUndo = function () { return this.index > 0; };
  UndoStack.prototype.canRedo = function () { return this.index < this.stack.length - 1; };
  UndoStack.prototype.current = function () { return this.stack[this.index]; };
  UndoStack.prototype.clear = function () { this.stack = []; this.index = -1; };

  O.UndoStack = UndoStack;
})(window.Officework = window.Officework || {});