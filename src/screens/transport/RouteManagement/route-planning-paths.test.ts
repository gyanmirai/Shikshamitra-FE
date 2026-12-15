import { it, expect } from 'vitest';

import {
  routeListHref,
  routeSetupHref,
  routeSummaryHref,
  routeWorkspaceHref,
} from './route-planning-paths';

it('keeps list filters when opening or closing an overlay', () => {
  const query = 'search=Junior&status=Draft&page=2&setup=old&routeId=old&view=stops&edit=details';
  expect(routeListHref(query)).toBe('/transport/routeManagement?search=Junior&status=Draft&page=2');
  expect(routeSetupHref('draft-1', query)).toBe(
    '/transport/routeManagement?search=Junior&status=Draft&page=2&setup=draft-1'
  );
  expect(routeSummaryHref('route-1', query)).toBe(
    '/transport/routeManagement?search=Junior&status=Draft&page=2&routeId=route-1&view=summary'
  );
  expect(routeWorkspaceHref('route-1', 'trips', query)).toBe(
    '/transport/routeManagement?search=Junior&status=Draft&page=2&routeId=route-1&view=trips'
  );
});
