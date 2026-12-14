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
  if (!records.has(kind)) records.set(kind, { rows: null, pending: null, error: null, stale: false });
  return records.get(kind);
 }
 function snapshot(kind) {
  const data = entry(kind);
  return { rows: data.rows, status: data.pending ? 'loading' : data.error ? 'error' :
   data.rows === null ? (isOnline() ? 'idle' : 'offline') : data.stale ? 'stale' : 'ready' };
 }
 function invalidate(kind, { clear = false } = {}) {
  const old = entry(kind);
  records.set(kind, { rows: clear ? null : old.rows, pending: null, error: null, stale: true });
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
   data.stale = false;
  }).catch(error => {
   if (records.get(kind) === data) data.error = error;
  }).finally(() => {
   data.pending = null;
  }).then(() => snapshot(kind));
  return data.pending;
 }
 return { load, snapshot, invalidate };
}
