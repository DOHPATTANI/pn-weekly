import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoadnetLedgerReads, requestedRoadnetLedgers } from '../src/roadnet-tab-loading.prototype.js';

test('registry, sections and search skip both heavy ledgers; refresh covers opened or active ledgers only', () => {
 for (const tab of ['search', 'routes', 'sections']) assert.deepEqual(requestedRoadnetLedgers(tab), []);
 assert.deepEqual(requestedRoadnetLedgers('pavement'), ['pavement']);
 assert.deepEqual(requestedRoadnetLedgers('row'), ['row']);
 assert.deepEqual(requestedRoadnetLedgers('pavement', ['pavement'], { refresh: true }), ['pavement']);
 assert.deepEqual(requestedRoadnetLedgers('row', ['pavement'], { refresh: true }), ['pavement', 'row']);
});

test('coalesces same tab, filters only requested data, and reuses loaded rows during offline navigation', async () => {
 const requests = [];
 let online = true;
 const readers = createRoadnetLedgerReads(async ({ kind }) => {
  requests.push(kind);
  return { segments: [{ id: kind }, { id: 'sample', sample: true }] };
 }, { isOnline: () => online, filter: rows => rows.filter(row => !row.sample) });
 assert.equal(readers.snapshot('pavement').rows, null);
 const first = readers.load('pavement'), second = readers.load('pavement');
 assert.equal(first, second);
 assert.equal(readers.snapshot('pavement').status, 'loading');
 assert.deepEqual(await first, { status: 'ready', rows: [{ id: 'pavement' }] });
 assert.deepEqual(requests, ['pavement']);
 online = false;
 assert.deepEqual(await readers.load('row'), { status: 'offline', rows: null });
 assert.deepEqual(await readers.load('pavement'), { status: 'ready', rows: [{ id: 'pavement' }] });
 online = true;
 assert.equal((await readers.load('row')).status, 'ready');
 assert.deepEqual(requests, ['pavement', 'row']);
});

test('refresh rejects outdated results, retains old snapshot on failure, and distinguishes valid empty from error', async () => {
 let resolve;
 const readers = createRoadnetLedgerReads(() => new Promise(r => { resolve = r; }));
 const old = readers.load('pavement');
 await Promise.resolve();
 const obsolete = resolve;
 readers.invalidate('pavement', { clear: true });
 const current = readers.load('pavement');
 await Promise.resolve();
 obsolete({ segments: [{ id: 'obsolete' }] });
 await old;
 assert.equal(readers.snapshot('pavement').status, 'loading');
 resolve({ segments: [{ id: 'current' }] });
 await current;
 readers.invalidate('pavement');
 assert.deepEqual(readers.snapshot('pavement'), { status: 'stale', rows: [{ id: 'current' }] });
 const failure = readers.load('pavement');
 await Promise.resolve();
 resolve({});
 assert.deepEqual(await failure, { status: 'error', rows: [{ id: 'current' }] });
 const retry = readers.load('pavement');
 await Promise.resolve();
 resolve({ segments: [] });
 assert.deepEqual(await retry, { status: 'ready', rows: [] });
});
