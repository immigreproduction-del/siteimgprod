(function installShuffleCycle(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ImmigreShuffleCycle = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createShuffleCycleApi() {
  function normalizeIds(ids) {
    return [...new Set((Array.isArray(ids) ? ids : []).map((id) => String(id || "").trim()).filter(Boolean))];
  }

  function contextIds(ids) {
    return normalizeIds(ids).sort((left, right) => left.localeCompare(right));
  }

  function sameContext(left, right) {
    const a = contextIds(left);
    const b = contextIds(right);
    return a.length === b.length && a.every((id, index) => id === b[index]);
  }

  function shuffled(ids, random = Math.random) {
    const result = [...ids];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const value = Number(random());
      const safeValue = Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.999999999) : 0;
      const target = Math.floor(safeValue * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  function avoidFirstRepeat(ids, previousId) {
    if (ids.length < 2 || !previousId || ids[0] !== previousId) return ids;
    const replacement = ids.findIndex((id) => id !== previousId);
    if (replacement > 0) [ids[0], ids[replacement]] = [ids[replacement], ids[0]];
    return ids;
  }

  function create(ids, currentId = "", random = Math.random) {
    const availableIds = normalizeIds(ids);
    const activeId = availableIds.includes(String(currentId || "")) ? String(currentId) : "";
    return {
      version: 1,
      contextIds: contextIds(availableIds),
      remainingIds: shuffled(availableIds.filter((id) => id !== activeId), random),
      playedIds: activeId ? [activeId] : [],
      lastPlayedId: activeId,
      cycleNumber: 1,
    };
  }

  function hydrate(rawState, ids, currentId = "", random = Math.random) {
    const availableIds = normalizeIds(ids);
    if (!rawState || rawState.version !== 1 || !sameContext(rawState.contextIds, availableIds)) {
      return create(availableIds, currentId, random);
    }

    const allowed = new Set(availableIds);
    const playedIds = normalizeIds(rawState.playedIds).filter((id) => allowed.has(id));
    const played = new Set(playedIds);
    const remainingIds = normalizeIds(rawState.remainingIds).filter((id) => allowed.has(id) && !played.has(id));
    const known = new Set([...playedIds, ...remainingIds]);
    const missing = shuffled(availableIds.filter((id) => !known.has(id)), random);
    remainingIds.push(...missing);

    const activeId = allowed.has(String(currentId || "")) ? String(currentId) : "";
    if (activeId) {
      const remainingIndex = remainingIds.indexOf(activeId);
      if (remainingIndex >= 0) remainingIds.splice(remainingIndex, 1);
      if (!played.has(activeId)) playedIds.push(activeId);
    }

    return {
      version: 1,
      contextIds: contextIds(availableIds),
      remainingIds,
      playedIds,
      lastPlayedId: activeId || String(rawState.lastPlayedId || ""),
      cycleNumber: Math.max(1, Number(rawState.cycleNumber || 1)),
    };
  }

  function markPlayed(rawState, ids, trackId, random = Math.random) {
    const state = hydrate(rawState, ids, trackId, random);
    const id = String(trackId || "");
    if (!id || !state.contextIds.includes(id)) return state;
    const remainingIndex = state.remainingIds.indexOf(id);
    if (remainingIndex >= 0) state.remainingIds.splice(remainingIndex, 1);
    if (!state.playedIds.includes(id)) state.playedIds.push(id);
    state.lastPlayedId = id;
    return state;
  }

  function takeNext(rawState, ids, currentId = "", random = Math.random) {
    const availableIds = normalizeIds(ids);
    if (!availableIds.length) return { id: "", state: create([], "", random), startedNewCycle: false };

    const state = hydrate(rawState, availableIds, currentId, random);
    let startedNewCycle = false;
    if (!state.remainingIds.length) {
      state.remainingIds = avoidFirstRepeat(shuffled(availableIds, random), String(currentId || state.lastPlayedId || ""));
      state.playedIds = [];
      state.cycleNumber += 1;
      startedNewCycle = true;
    }

    const id = state.remainingIds.shift() || "";
    if (id && !state.playedIds.includes(id)) state.playedIds.push(id);
    if (id) state.lastPlayedId = id;
    return { id, state, startedNewCycle };
  }

  function peekNext(rawState, ids, currentId = "") {
    const availableIds = normalizeIds(ids);
    if (!rawState || !sameContext(rawState.contextIds, availableIds)) return "";
    const current = String(currentId || "");
    return normalizeIds(rawState.remainingIds).find((id) => availableIds.includes(id) && id !== current) || "";
  }

  function hydrateHistory(rawState, availableIds = [], maxEntries = 100) {
    const allowedIds = normalizeIds(availableIds);
    const allowed = allowedIds.length ? new Set(allowedIds) : null;
    const sourceIds = Array.isArray(rawState?.ids) ? rawState.ids : [];
    let ids = sourceIds
      .map((id) => String(id || "").trim())
      .filter((id) => id && (!allowed || allowed.has(id)));
    const limit = Math.max(1, Number(maxEntries || 100));
    const removed = Math.max(0, ids.length - limit);
    if (removed) ids = ids.slice(removed);
    const rawIndex = Number.isInteger(rawState?.index) ? rawState.index - removed : ids.length - 1;
    const index = ids.length ? Math.min(Math.max(rawIndex, 0), ids.length - 1) : -1;
    return {
      version: 1,
      ids,
      index,
      updatedAt: Math.max(0, Number(rawState?.updatedAt || 0)),
    };
  }

  function pushHistory(rawState, trackId, maxEntries = 100, now = Date.now()) {
    const id = String(trackId || "").trim();
    const state = hydrateHistory(rawState, [], maxEntries);
    if (!id) return state;
    if (state.ids[state.index] === id) {
      state.updatedAt = now;
      return state;
    }
    state.ids = state.ids.slice(0, state.index + 1);
    state.ids.push(id);
    const limit = Math.max(1, Number(maxEntries || 100));
    if (state.ids.length > limit) state.ids = state.ids.slice(state.ids.length - limit);
    state.index = state.ids.length - 1;
    state.updatedAt = now;
    return state;
  }

  function moveHistory(rawState, offset, now = Date.now()) {
    const state = hydrateHistory(rawState);
    const target = state.index + Number(offset || 0);
    if (!state.ids.length || target < 0 || target >= state.ids.length) {
      return { id: "", state, moved: false };
    }
    state.index = target;
    state.updatedAt = now;
    return { id: state.ids[target], state, moved: true };
  }

  return { create, hydrate, markPlayed, takeNext, peekNext, shuffled, hydrateHistory, pushHistory, moveHistory };
});
