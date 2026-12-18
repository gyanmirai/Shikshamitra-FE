import { transportPaths } from 'src/constants/transport-menu';

export const routesHref = transportPaths.routeManagement;

function routeListParams(query: string) {
  const params = new URLSearchParams(query);
  ['setup', 'routeId', 'view', 'edit'].forEach((name) => params.delete(name));
  return params;
}

export function routeListHref(query = '') {
  const params = routeListParams(query);
  return params.size ? `${routesHref}?${params}` : routesHref;
}

export function routeSetupHref(routeId = 'new', query = '') {
  const params = routeListParams(query);
  params.set('setup', routeId);
  return `${routesHref}?${params}`;
}

export function routeSummaryHref(routeId: string, query = '') {
  const params = routeListParams(query);
  params.set('routeId', routeId);
  params.set('view', 'summary');
  return `${routesHref}?${params}`;
}
