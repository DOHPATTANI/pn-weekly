import { pathToFileURL } from 'node:url';

const origin = 'https://iiuearxdsbilcpsfzhyp.supabase.co';
const fields = [
  'registryReadReady', 'pavementReadReady', 'rightOfWayReadReady',
  'rawStagingPrivate', 'auditSnapshotsPrivate', 'approvedReadProjections',
  'anonymousMutationsBlocked', 'jurisdictionCodesPreserved',
];

export async function verifyRoadnetRelease(config, request = fetch) {
  if (config?.url !== origin || typeof config.key !== 'string' || !config.key.trim()) {
    throw new Error('PN Weekly release configuration does not match the expected project.');
  }
  // The future contract returns catalog-derived booleans only. Never fall back
  // to registry, audit or import-data readers to infer privacy from their rows.
  const response = await request(origin + '/rest/v1/rpc/pn2_roadnet_release_compatibility', {
    method: 'POST',
    headers: { apikey: config.key, 'Content-Type': 'application/json' },
    body: '{}',
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error('Roadnet release contract unavailable (HTTP ' + response.status + ').');
  }
  const contract = await response.json();
  if (contract?.version !== 1 || Object.keys(contract).length !== fields.length + 1) {
    throw new Error('Unrecognized Roadnet release contract.');
  }
  const unsafe = fields.filter(field => !Object.hasOwn(contract, field) || contract[field] !== true);
  if (unsafe.length) throw new Error('Roadnet release checks failed: ' + unsafe.join(', '));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { cloud } = await import('../app.js');
    await verifyRoadnetRelease(cloud.config());
    console.log('Roadnet release contract verified (status only).');
  } catch (error) {
    // Do not print response payloads or request/configuration data.
    console.error(error.message.startsWith('Roadnet release') || error.message.startsWith('PN Weekly release')
      || error.message === 'Unrecognized Roadnet release contract.'
      ? error.message : 'Roadnet release contract could not be verified.');
    process.exitCode = 1;
  }
}
