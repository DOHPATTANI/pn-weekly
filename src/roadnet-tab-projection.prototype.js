import { selectPavementViewModel, selectRowViewModel } from './highway-selectors.js';

// Dormant adapter. The caller must match the registry snapshot and the
// ledger request to the same opaque scope key; this function does not invent
// a workspace filter or reinterpret fiscal year as a pavement survey year.
export function createRoadnetFilterProjection(readScope) {
 return (kind, rows, filters) => {
  const context = readScope(kind);
  if (!context?.scopeKey || context.scopeKey !== context.registryScopeKey ||
     context.scopeKey !== context.ledgerScopeKey || !Array.isArray(rows) ||
     !Array.isArray(context.registryData?.routes) || !Array.isArray(context.registryData?.sections)) return null;
  const args = { registryData: context.registryData, filters, config: context.config };
  if (kind === 'pavement') return selectPavementViewModel({ ...args, pavementSegments: rows }).filteredSegments;
  if (kind === 'row') return selectRowViewModel({ ...args, rowSegments: rows }).filteredSegments;
  throw new TypeError('Unsupported road ledger');
 };
}
