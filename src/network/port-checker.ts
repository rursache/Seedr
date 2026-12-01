import type { PortCheckNode, PortCheckResult } from '../types/index.js';
import { createLogger } from '../shared/logger.js';

const logger = createLogger('port-checker');

const CHECK_HOST_API = 'https://check-host.net';
const POLL_DELAY = 3000;
const MAX_POLLS = 10;

export type { PortCheckNode, PortCheckResult };

function isSuccess(result: unknown): boolean {
  if (!Array.isArray(result) || result.length === 0) return false;
  const entry = result[0];
  return typeof entry === 'object' && entry !== null && 'time' in entry && !('error' in entry);
}

export async function checkPortReachable(ip: string, port: number): Promise<PortCheckResult> {
  const host = `${ip}:${port}`;

  const startRes = await fetch(`${CHECK_HOST_API}/check-tcp?host=${encodeURIComponent(host)}&max_nodes=4`, {
    headers: { Accept: 'application/json' },
  });

  if (!startRes.ok) {
    throw new Error(`check-host.net returned ${startRes.status}`);
  }

  const startData = await startRes.json() as {
    ok?: number;
    error?: string;
    request_id?: string;
    nodes?: Record<string, [string, string]>;
  };

  if (startData.error === 'limit_exceeded') {
    throw new Error('Rate limited, retry in a minute');
  }
  if (startData.error) {
    throw new Error(`check-host.net refused the check: ${startData.error}`);
  }
  if (!startData.ok || !startData.request_id) {
    throw new Error('Failed to start port check');
  }

  const requestId = startData.request_id;
  const nodeLocations = new Map<string, string>();
  for (const [nodeId, info] of Object.entries(startData.nodes ?? {})) {
    nodeLocations.set(nodeId, (info as string[])[1] || nodeId);
  }

  let resultData: Record<string, any> = {};

  for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
    await new Promise((r) => setTimeout(r, POLL_DELAY));

    const resultRes = await fetch(`${CHECK_HOST_API}/check-result/${requestId}`, {
      headers: { Accept: 'application/json' },
    });

    if (!resultRes.ok) {
      throw new Error(`check-host.net result returned ${resultRes.status}`);
    }

    resultData = await resultRes.json() as Record<string, any>;

    const answers = Object.values(resultData);
    if (answers.every((v) => v !== null) || answers.some(isSuccess)) break;
  }

  if (Object.values(resultData).every((v) => v === null)) {
    throw new Error('Check timed out, retry');
  }

  const nodes: PortCheckNode[] = [];
  let anyReachable = false;

  for (const [nodeId, result] of Object.entries(resultData)) {
    const location = nodeLocations.get(nodeId) || nodeId;

    if (result === null) {
      nodes.push({ location, success: false, error: 'No answer from this node' });
      continue;
    }

    if (!Array.isArray(result) || result.length === 0) {
      nodes.push({ location, success: false, error: 'No result' });
      continue;
    }

    const entry = result[0];

    if (typeof entry === 'object' && entry !== null) {
      if ('error' in entry) {
        nodes.push({ location, success: false, error: String(entry.error) });
      } else if ('time' in entry) {
        anyReachable = true;
        nodes.push({ location, success: true, time: entry.time });
      } else {
        nodes.push({ location, success: false, error: 'Unexpected response' });
      }
    } else {
      nodes.push({ location, success: false, error: 'Unexpected response' });
    }
  }

  logger.info({ ip, port, reachable: anyReachable, nodeCount: nodes.length }, 'Port check complete');

  return { reachable: anyReachable, nodes };
}
