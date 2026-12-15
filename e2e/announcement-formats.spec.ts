import { expect, test } from '@playwright/test';

const examples = [
  {
    title: 'Library hours',
    message: 'The library opens at 9 AM.',
    expected: 'The library opens at 9 AM.',
  },
  {
    title: 'Sports practice',
    message: 'Bring a water bottle.',
    format: 'Hello {{recipient_name}}\n{{message}}',
    expected: 'Hello Aarav Shah',
  },
  {
    title: 'Science fair',
    message: 'Projects are due soon.',
    format: 'Update: {{title}}\n{{message}}',
    expected: 'Update: Science fair',
  },
  {
    title: 'Permission slip',
    message: 'Return the signed form.',
    format: 'Due {{due_at}}\n{{message}}',
    expected: 'Due [Time pending]',
  },
  {
    title: 'Music rehearsal',
    message: 'Meet in the activity room.',
    format: 'Published {{publish_at}}\n{{message}}',
    expected: 'Published [Time pending]',
  },
  {
    title: 'Timetable',
    message: 'See the new timetable.',
    format: '{{message}}\n{{action_link}}',
    link: 'https://example.test/timetable',
    expected: 'https://example.test/timetable',
  },
  {
    title: 'Parent workshop',
    message: 'The workshop starts at 10 AM.',
    format: '{{family_name}}\n{{message}}',
    expected: 'Unknown field: family_name.',
  },
  {
    title: 'Art club',
    message: 'Bring your sketchbook.',
    format: '{{recipient_name\n{{message}}',
    expected: 'A field is incomplete.',
  },
  {
    title: 'Bus route',
    message: 'Use the east entrance.',
    format: 'Custom notice\n{{message}}',
    reset: true,
    expected: 'Use the east entrance.',
  },
  {
    title: 'School assembly',
    message: 'Report to the hall.',
    format: '{{message}}',
    editAfter: 'Meet in the courtyard.',
    expected: 'Report to the hall.',
  },
];

test.describe('Announcement channel formats', () => {
  test.setTimeout(120_000);

  for (const example of examples) {
    test(example.title, async ({ page }) => {
      await page.goto('/communication/announcement', { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: 'Add announcement', exact: true }).first().click();
      await page.getByRole('textbox', { name: /title/i }).fill(example.title);
      await page.getByRole('textbox', { name: 'Announcement message' }).fill(example.message);
      await page.getByRole('checkbox', { name: 'In-App', exact: true }).check();
      if (example.link) await page.getByLabel('Action link').fill(example.link);

      if (example.format) {
        await page.getByRole('button', { name: 'Edit format' }).click();
        await page.getByLabel('Body format').fill(example.format);
      }
      if (example.reset) {
        await page.getByRole('button', { name: 'Reset to default' }).click();
        await expect(page.getByLabel('Body format')).toHaveValue('{{message}}\n{{action_link}}');
      }

      await page.getByRole('button', { name: 'Preview formats' }).click();
      const preview = page.getByRole('region', { name: 'Sample channel preview' });
      await expect(preview).toContainText(example.expected);
      if (example.reset) await expect(preview).not.toContainText('Custom notice');
      if (example.editAfter) {
        await page.getByRole('textbox', { name: 'Announcement message' }).fill(example.editAfter);
        await expect(preview).not.toContainText(example.expected);
        await page.getByRole('button', { name: 'Preview formats' }).click();
        await expect(preview).toContainText(example.editAfter);
      }
    });
  }
});
