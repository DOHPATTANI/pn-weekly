import { selectPavementViewModel, selectRowViewModel } from './highway-selectors.js';

// Require an unfiltered RPC request envelope as provenance to avoid partial counts.
export function coversRoadnetLedgerBadge(request, kind) {
 return (kind === 'row' || kind === 'pavement') &&
  request?.requested_kind === kind && request.requested_section_id === null &&
  request.requested_survey_year === null;
}

// Dormant adapter. The caller must match the registry snapshot and the
// ledger request to the same opaque scope key; this function does not invent
// a workspace filter or reinterpret fiscal year as a pavement survey year.
export function createRoadnetFilterProjection(readScope) {
 return (kind, rows, filters) => {
  const context = readScope(kind);
  if (!context?.scopeKey || context.scopeKey !== context.registryScopeKey ||
     context.scopeKey !== context.ledgerScopeKey || !coversRoadnetLedgerBadge(context.ledgerRequest, kind) || !Array.isArray(rows) ||
     !Array.isArray(context.registryData?.routes) || !Array.isArray(context.registryData?.sections)) return null;
  const args = { registryData: context.registryData, filters, config: context.config };
  if (kind === 'pavement') return selectPavementViewModel({ ...args, pavementSegments: rows }).filteredSegments;
  if (kind === 'row') return selectRowViewModel({ ...args, rowSegments: rows }).filteredSegments;
  throw new TypeError('Unsupported road ledger');
 };
}
