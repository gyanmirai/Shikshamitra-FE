import type { Page } from '@playwright/test';

export async function mockSessionPermissions(
  page: Page,
  permissions: { name: string; isGranted: boolean }[]
) {
  await page.route('**/api/host/session-context?includePermissions=true', async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const context = await response.json();
    if (context.accountMode !== 'tenant') return route.fulfill({ response });
    return route.fulfill({ response, json: { ...context, permissions } });
  });
}
