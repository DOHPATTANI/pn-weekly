import { pathToFileURL } from 'node:url';

const origin = 'https://iiuearxdsbilcpsfzhyp.supabase.co';
const checks = ['registry_writes_blocked', 'phase2_writes_blocked',
  'shared_read_summaries_safe', 'read_only_ready'];

export async function verifyRoadnetReadonly(config, request = fetch) {
  if (config?.url !== origin || typeof config.key !== 'string' || !config.key.trim()) {
    throw new Error('PN Weekly release configuration does not match the expected project.');
  }
  const reply = await request(origin + '/rest/v1/rpc/pn2_roadnet_readonly_release_compatibility', {
    method: 'POST',
    headers: { apikey: config.key, 'Content-Type': 'application/json' },
    body: '{}',
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  if (!reply.ok) throw new Error('Roadnet read-only status unavailable (HTTP ' + reply.status + ').');
  const status = await reply.json();
  if (status?.contract_version !== 1 || Object.keys(status).length !== checks.length + 1) {
    throw new Error('Unrecognized Roadnet read-only contract.');
  }
  const unsafe = checks.filter(key => !Object.hasOwn(status, key) || status[key] !== true);
  if (unsafe.length) throw new Error('Roadnet read-only checks failed: ' + unsafe.join(', '));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { cloud } = await import('../app.js');
    await verifyRoadnetReadonly(cloud.config());
    console.log('PN Weekly Roadnet read-only status verified (no record access).');
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    console.error(/^(PN Weekly release configuration|Roadnet read-only|Unrecognized Roadnet read-only contract)/.test(message)
      ? message : 'PN Weekly read-only release status could not be verified.');
    process.exitCode = 1;
  }
}
