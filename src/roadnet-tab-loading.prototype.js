const kinds = new Set(['pavement', 'row']);

// Opt-in prototype; this is not imported by the runtime until page/cache parity
// is verified. A skipped read is never equivalent to a loaded empty ledger.
export function requestedRoadnetLedgers(tab, loaded = [], { refresh = false } = {}) {
 const active = kinds.has(tab) ? [tab] : [];
 return refresh ? [...new Set([...loaded.filter(kind => kinds.has(kind)), ...active])] : active;
}

export function createRoadnetLedgerReads(read, { isOnline = () => true, filter = rows => rows } = {}) {
 const records = new Map();
 function entry(kind) {
  if (!kinds.has(kind)) throw new TypeError('Unsupported road ledger');
  if (!records.has(kind)) records.set(kind, { rows: null, pending: null, error: null, stale: false, provenance: null });
  return records.get(kind);
 }
 function snapshot(kind) {
  const data = entry(kind);
  return { rows: data.rows, status: data.pending ? 'loading' : data.error ? 'error' :
   data.rows === null ? (isOnline() ? 'idle' : 'offline') : data.stale ? 'stale' : 'ready' };
 }
 function invalidate(kind, { clear = false } = {}) {
  const old = entry(kind);
  records.set(kind, { rows: clear ? null : old.rows, pending: null, error: null, stale: true, provenance: null });
 }
 function load(kind) {
  const data = entry(kind);
  if (data.pending) return data.pending;
  if (!isOnline() || (data.rows !== null && !data.stale && !data.error)) return Promise.resolve(snapshot(kind));
  data.error = null;
  data.pending = Promise.resolve().then(() => read({ kind })).then(result => {
   if (records.get(kind) !== data) return;
   if (!Array.isArray(result?.segments)) throw new TypeError('Ledger response missing segments');
   data.rows = filter(result.segments, kind);
   data.provenance = result.provenance ?? null;
   data.stale = false;
  }).catch(error => {
   if (records.get(kind) === data) data.error = error;
  }).finally(() => {
   data.pending = null;
  }).then(() => snapshot(kind));
  return data.pending;
 }
 return { load, snapshot, invalidate, provenance: kind => entry(kind).provenance };
}

// Keep the existing controller fully authoritative unless explicitly enabled.
// filterVisible must call the same view-model projection used for badges.
export function createRoadnetTabController({
 enabled = false, reads, filterVisible, fallback, refreshImportHistory, isOnline = () => true
}) {
 let active = 'search';
 const wanted = new Set();
 const load = kind => {
  wanted.add(kind);
  return reads.load(kind);
 };
 async function event(type, { tab = active, kind, registryChanged = false } = {}) {
  if (!enabled) return fallback(type, { tab, kind, registryChanged });
  if (registryChanged) wanted.clear();
  if (type === 'startup' || type === 'tab') {
   if (registryChanged) for (const name of kinds) reads.invalidate(name, { clear: true });
   active = tab;
   return kinds.has(tab) ? load(tab) : undefined;
  }
  if (!['save', 'import', 'reconnect'].includes(type)) throw new TypeError('Unsupported roadnet event');
  // Changed registry identity invalidates even in-flight rows from the old scope.
  if (registryChanged) for (const name of kinds) reads.invalidate(name, { clear: true });
  else if (kinds.has(kind)) reads.invalidate(kind);
  else for (const name of wanted) reads.invalidate(name);
  const refresh = registryChanged || type === 'reconnect' || !kinds.has(kind)
   ? [...wanted] : wanted.has(kind) ? [kind] : [];
  if (kinds.has(active) && (registryChanged || !kinds.has(kind) || active === kind) && !refresh.includes(active)) refresh.push(active);
  return Promise.all([
   ...refresh.map(load),
   // Keep existing import-history policy; this is not a heavy-ledger scope change.
   ...((type === 'import' || type === 'reconnect') && refreshImportHistory && isOnline() ? [refreshImportHistory(type)] : [])
  ]);
 }
 function ledger(kind, filters) {
  if (!enabled) return fallback('ledger', { kind, filters });
  const data = reads.snapshot(kind);
  // Keep stale rows visible, but never publish their count as current.
  const projected = data.status === 'ready' ? filterVisible(kind, data.rows, filters, reads.provenance?.(kind)) : null;
  return { ...data, count: Array.isArray(projected) ? projected.length : null };
 }
 return { event, ledger };
}
