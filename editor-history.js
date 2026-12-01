(function exposeBezierEditorHistory(global) {
  "use strict";

  function defaultClone(value) {
    if (typeof structuredClone === "function") return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function create({ limit = 100, clone = defaultClone } = {}) {
    const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.round(limit)) : 100;
    let undoStack = [];
    let redoStack = [];

    function trim(stack) {
      if (stack.length > safeLimit) stack.splice(0, stack.length - safeLimit);
      return stack;
    }

    function sameState(before, after) {
      try {
        return JSON.stringify(before) === JSON.stringify(after);
      } catch (_error) {
        return false;
      }
    }

    function commit(before, after) {
      if (sameState(before, after)) return false;
      trim(undoStack).push(clone(before));
      trim(undoStack);
      redoStack = [];
      return true;
    }

    function undo(current) {
      if (!undoStack.length) return null;
      const previous = undoStack.pop();
      redoStack.push(clone(current));
      trim(redoStack);
      return clone(previous);
    }

    function redo(current) {
      if (!redoStack.length) return null;
      const next = redoStack.pop();
      undoStack.push(clone(current));
      trim(undoStack);
      return clone(next);
    }

    function clear() {
      undoStack = [];
      redoStack = [];
    }

    function exportStacks() {
      return { undo: clone(undoStack), redo: clone(redoStack) };
    }

    function importStacks(value) {
      const source = value && typeof value === "object" ? value : {};
      undoStack = trim(Array.isArray(source.undo) ? clone(source.undo) : []);
      redoStack = trim(Array.isArray(source.redo) ? clone(source.redo) : []);
    }

    return Object.freeze({
      commit,
      undo,
      redo,
      clear,
      exportStacks,
      importStacks,
      get canUndo() {
        return undoStack.length > 0;
      },
      get canRedo() {
        return redoStack.length > 0;
      },
      get undoCount() {
        return undoStack.length;
      },
      get redoCount() {
        return redoStack.length;
      },
    });
  }

  global.BezierEditorHistory = Object.freeze({ create });
})(typeof window === "object" ? window : globalThis);
