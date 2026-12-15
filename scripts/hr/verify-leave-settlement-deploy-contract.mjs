const definitionPath = '/api/abp/api-definition?includeTypes=false';
const requiredGetPaths = [
  '/api/leave-management/year-end-settlements/page',
  '/api/leave-management/year-end-settlements/{runId}/export',
];

function valuesOfRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The staging API definition is malformed.');
  }
  return Object.values(value);
}

function normalizePath(path) {
  const absolutePath = path.startsWith('/') ? path : `/${path}`;
  return absolutePath.replace(/\/$/, '').toLowerCase();
}

function missingRoutes(definition) {
  const getPaths = new Set();

  for (const module of valuesOfRecord(definition?.modules)) {
    for (const controller of valuesOfRecord(module?.controllers)) {
      for (const action of valuesOfRecord(controller?.actions)) {
        if (typeof action?.httpMethod !== 'string' || typeof action.url !== 'string') {
          throw new Error('The staging API definition is malformed.');
        }
        if (action.httpMethod.toUpperCase() === 'GET') {
          getPaths.add(normalizePath(action.url));
        }
      }
    }
  }

  return requiredGetPaths.filter((path) => !getPaths.has(normalizePath(path)));
}

function parseOrigin(origin) {
  try {
    const url = new URL(origin);
    if (['https:', 'http:'].includes(url.protocol) && url.href === `${url.origin}/`) {
      return url.origin;
    }
  } catch {
    // Use the same error for any invalid origin without printing its value.
  }
  throw new Error('Supply the staging API origin as the only argument.');
}

async function loadDefinition(origin) {
  let response;
  try {
    response = await fetch(new URL(definitionPath, origin), {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error('Could not reach the staging API definition.');
  }
  if (!response.ok) {
    throw new Error(`The staging API definition returned HTTP ${response.status}.`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error('The staging API definition is malformed.');
  }
}

try {
  const [origin, ...extraArgs] = process.argv.slice(2);
  if (extraArgs.length) throw new Error('Supply the staging API origin as the only argument.');
  const missing = missingRoutes(await loadDefinition(parseOrigin(origin)));
  if (missing.length) {
    throw new Error(`Missing GET routes: ${missing.join(', ')}.`);
  }
  console.log('Staging API supports paged leave settlement and export.');
} catch (error) {
  console.error(`Leave settlement publish check failed. ${error.message}`);
  process.exitCode = 1;
}
