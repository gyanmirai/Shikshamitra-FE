import { test, expect } from '@playwright/test';

import { createRoomFixture } from '../fixtures/room-capacity/mock-state';

test('manage facilities from the room form', async ({ page, request }) => {
  await request.get('/fixture/reset');
  await page.goto('/?theme=dark');
  await page.getByRole('button', { name: 'Add room', exact: true }).click();
  const room = page.getByRole('dialog', { name: 'Add Room', exact: true });
  await room.getByRole('checkbox', { name: 'Whiteboard', exact: true }).check();
  await room.getByRole('button', { name: 'Edit Whiteboard', exact: true }).click();
  await room.getByRole('textbox', { name: 'Feature name' }).fill('Smart board');
  await room.getByRole('button', { name: 'Save feature', exact: true }).click();
  await expect(room.getByRole('checkbox', { name: 'Smart board', exact: true })).toBeChecked();

  await room.getByRole('button', { name: 'Delete Smart board', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete Feature?' });
  await confirm.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(room.getByRole('checkbox', { name: 'Smart board', exact: true })).toBeChecked();
  await room.getByRole('button', { name: 'Delete Smart board', exact: true }).click();
  await confirm.getByRole('button', { name: 'Delete feature', exact: true }).click();
  await expect(room.getByRole('checkbox', { name: 'Smart board', exact: true })).toHaveCount(0);
  await expect(room.getByRole('textbox', { name: 'Extra feature' })).toBeFocused();

  const writes = await (await request.get('/fixture/writes')).json();
  expect(writes.map(({ method }: { method: string }) => method)).toEqual(['PUT', 'DELETE']);
});

['light', 'dark'].forEach((theme) => {
  test(`${theme}: keep the full floor locked and move the room draft to a new floor`, async ({ page }) => {
    const fixture = createRoomFixture();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const contentType = request.headers()['content-type'] ?? '';
      const body = contentType.includes('multipart/form-data')
        ? JSON.parse(String((await new Request(request.url(), {
            method: request.method(),
            headers: { 'content-type': contentType },
            body: request.postData(),
          }).formData()).get('input')))
        : request.postDataJSON() ?? {};
      const result = fixture.respond(
        request.method(),
        new URL(request.url()).pathname,
        body
      );
      await route.fulfill(result);
    });
    await page.goto(`/?theme=${theme}`);
    await page.getByRole('button', { name: 'Add room', exact: true }).click();
    const room = page.getByRole('dialog', { name: 'Add Room', exact: true });
    await room.getByLabel('Room name/no.').fill('Test Room 102');
    await room.getByRole('combobox', { name: 'Building' }).click();
    await page.getByRole('option', { name: 'Test Building', exact: true }).click();
    await room.getByRole('combobox', { name: 'Floor' }).click();
    await page.getByRole('option', { name: 'Test Floor', exact: true }).click();
    await expect(room.getByText('Room Limit Reached', { exact: true })).toBeVisible();
    await expect(room.getByRole('button', { name: 'Submit', exact: true })).toBeDisabled();
    await page.screenshot({
      path: test.info().outputPath(`capacity-full-${theme}.png`),
      fullPage: true,
    });
    expect(fixture.writes).toEqual([]);
    await room.getByRole('combobox', { name: 'Room type' }).click();
    await page.getByRole('option', { name: 'Classroom', exact: true }).click();
    await room.getByRole('spinbutton', { name: 'Columns' }).fill('2');
    await room.getByLabel('Students per bench').fill('2');
    await room.getByRole('spinbutton', { name: 'Column 1 rows' }).fill('3');
    await room.getByRole('spinbutton', { name: 'Column 2 rows' }).fill('4');
    const benchTotal = room.getByRole('status', { name: 'Total benches', exact: true });
    const studentCapacity = room.getByRole('status', { name: 'Total student capacity' });
    await expect(benchTotal).toHaveText('7');
    await expect(studentCapacity).toHaveText('14');
    await studentCapacity.click();
    await expect(studentCapacity).not.toBeFocused();
    const features = room.getByRole('group', { name: 'Room features' });
    const selectAll = features.getByRole('checkbox', { name: 'Select all', exact: true });
    const projector = features.getByRole('checkbox', { name: 'Projector', exact: true });
    const whiteboard = features.getByRole('checkbox', { name: 'Whiteboard', exact: true });
    await selectAll.press('Space');
    await expect(features.getByRole('status')).toHaveText('2 of 2 selected');
    await expect(projector).toBeChecked();
    await expect(whiteboard).toBeChecked();
    await whiteboard.uncheck();
    await expect(selectAll).toHaveAttribute('aria-checked', 'mixed');
    await selectAll.press('Space');
    await selectAll.press('Space');
    await expect(features.getByRole('status')).toHaveText('0 of 2 selected');
    await projector.check();
    await room.getByRole('button', { name: 'Edit building', exact: true }).click();
    const building = page.getByRole('dialog', { name: 'Edit Building', exact: true });
    const description = building.getByRole('textbox', { name: 'Description', exact: true });
    await expect(description).toHaveAttribute('maxlength', '500');
    const full = building.getByRole('listitem', { name: 'Floor 1' });
    await expect(full.getByLabel('Total rooms')).toHaveAttribute('readonly', '');
    await expect(full.getByRole('button', { name: 'Remove floor 1' })).toBeDisabled();
    await building.getByRole('button', { name: 'Add floor', exact: true }).click();
    const newFloor = building.getByRole('listitem', { name: 'Floor 2' });
    await newFloor.getByLabel('Floor name').fill('New Floor');
    await newFloor.getByLabel('Total rooms').fill('2');
    await building.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(building).toHaveCount(0);
    await expect(room.getByLabel('Room name/no.')).toBeFocused();
    await expect(room.getByText('Room Limit Reached', { exact: true })).toBeVisible();
    await room.getByRole('combobox', { name: 'Floor' }).click();
    await page.getByRole('option', { name: 'New Floor', exact: true }).click();
    await expect(room.getByText('Room Limit Reached', { exact: true })).toHaveCount(0);
    await expect(room.getByLabel('Room name/no.')).toHaveValue('Test Room 102');
    await expect(room.getByRole('combobox', { name: 'Building' })).toContainText('Test Building');
    await expect(room.getByRole('combobox', { name: 'Floor' })).toContainText('New Floor');
    await expect(room.getByRole('combobox', { name: 'Room type' })).toContainText('Classroom');
    await expect(room.getByRole('spinbutton', { name: 'Column 1 rows' })).toHaveValue('3');
    await expect(room.getByRole('spinbutton', { name: 'Column 2 rows' })).toHaveValue('4');
    await expect(room.getByRole('checkbox', { name: 'Projector', exact: true })).toBeChecked();
    await expect(room.getByRole('button', { name: 'Submit', exact: true })).toBeEnabled();
    expect(fixture.writes).toEqual([
      {
        method: 'PUT',
        path: '/api/institute-setup/buildings/synthetic-building',
        body: {
          buildingName: 'Test Building',
          description: 'Synthetic building for local browser validation.',
          totalFloors: 2,
          floorsToUpdate: [
            { id: 'synthetic-floor', floorNo: 1, floorName: 'Test Floor', totalRoom: 1 },
          ],
          floorsToAdd: [{ floorNo: 2, floorName: 'New Floor', totalRoom: 2 }],
          floorIdsToDelete: [],
        },
      },
    ]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
    await page.screenshot({
      path: test.info().outputPath(`capacity-recovered-${theme}.png`),
      fullPage: true,
    });
    await room.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(room).toHaveCount(0);
    expect(fixture.writes.filter((write) => write.method === 'POST')).toEqual([
      {
        method: 'POST',
        path: '/api/institute-setup/rooms',
        body: {
          roomName: 'Test Room 102',
          capacity: 14,
          buildingId: 'synthetic-building',
          buildingName: 'Test Building',
          floorId: 'synthetic-floor-2',
          floorName: 'New Floor',
          roomTypeId: 'synthetic-type',
          roomTypeName: 'Classroom',
          totalBenches: 7,
          benchCapacity: 2,
          columnRows: [3, 4],
          benchesPerRow: 4,
          benchesPerColumn: 2,
          features: ['Projector'],
          removeImage: false,
        },
      },
    ]);
    expect(errors).toEqual([]);
  });
});

test('aligns uneven bench columns to the back and shows the door entry', async ({ page }) => {
  await page.goto('/?theme=dark');
  await page.getByRole('button', { name: 'Add room', exact: true }).click();
  const room = page.getByRole('dialog', { name: 'Add Room', exact: true });
  await room.getByRole('spinbutton', { name: 'Columns', exact: true }).fill('3');
  await room.getByLabel('Students per bench').fill('2');
  await room.getByRole('spinbutton', { name: 'Column 1 rows' }).fill('5');
  await room.getByRole('spinbutton', { name: 'Column 2 rows' }).fill('4');
  await room.getByRole('spinbutton', { name: 'Column 3 rows' }).fill('5');
  await room.getByRole('button', { name: 'Preview room' }).click();

  const preview = page.getByRole('dialog', { name: 'Room Preview' });
  const layout = preview.getByRole('img', { name: /Total capacity 28/ });
  await expect(layout).toBeVisible();

  const firstColumn = layout.getByText('Column 1', { exact: true }).locator('..');
  const middleColumn = layout.getByText('Column 2', { exact: true }).locator('..');
  const benchY = (column: typeof firstColumn, bench: number) =>
    column
      .getByText(`Bench ${bench}`, { exact: true })
      .evaluate((label) => label.getBoundingClientRect().top);

  expect(await benchY(middleColumn, 1)).toBeCloseTo(await benchY(firstColumn, 2), 1);
  expect(await benchY(middleColumn, 4)).toBeCloseTo(await benchY(firstColumn, 5), 1);
  await expect(layout.getByText('Door entry', { exact: true })).toBeVisible();
  await expect(layout).toHaveAccessibleName(/Door entry shown at the front left/);
});
