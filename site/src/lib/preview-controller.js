// Serialize loads: the animated runtime can return the same shared handle to concurrent callers.
export function createPreviewController(loadCursor) {
  let active = null;
  let requested = null;
  let generation = 0;
  let pending = Promise.resolve();

  function stop(el) {
    if (el && requested !== el && active?.el !== el) return;
    generation++;
    requested = null;
    active?.cursor?.destroy();
    active = null;
  }

  function start(el, options) {
    stop();
    requested = el;
    const mine = ++generation;
    const result = pending.then(async () => {
      if (mine !== generation) return null;
      let cursor;
      try {
        cursor = await loadCursor({ ...options, scope: el });
      } catch (err) {
        console.warn(err);
        return null;
      }
      if (mine !== generation) {
        cursor?.destroy();
        return null;
      }
      active = { el, cursor };
      return cursor;
    });
    pending = result.then(() => undefined, () => undefined);
    return result;
  }

  return { start, stop };
}
