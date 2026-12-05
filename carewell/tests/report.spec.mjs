import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('carewell.seeded.carer-1', '1'); } catch {} });
});

async function saveExampleLogs(page) {
  await page.goto('/');
  await page.locator('#hero-demo').click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();
  await page.evaluate(async () => {
    const { saveLog } = await import('/storage.mjs');
    const savedAt = '2026-12-01T20:00:00Z';
    await saveLog({ id: 'original-id', care: 'Helped Dad dress for 30 minutes.', occurredOn: '2026-12-01', savedAt });
    await saveLog({ id: 'undated-id', care: 'Drove Dad to an appointment.', savedAt });
    await saveLog({ id: 'different-person', care: 'Helped a neighbour.', occurredOn: '2026-12-01', savedAt });
  });
}

test('builds a printable report from selected IndexedDB entries while offline', async ({ page, context }) => {
  await saveExampleLogs(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await page.evaluate(() => { location.hash = '#/support'; });
  await page.getByRole('link', { name: /Prepare a care evidence report/ }).click();
  await expect(page.getByRole('heading', { name: 'Care evidence report' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Who is the report for?').selectOption('continuingHealthcare');
  await page.getByLabel('From', { exact: true }).fill('2026-12-01');
  await page.getByLabel('To', { exact: true }).fill('2026-12-01');
  await page.getByRole('checkbox', { name: /Helped a neighbour/ }).uncheck();
  await page.getByRole('checkbox', { name: /without a date of care/ }).check();
  await page.getByLabel('Carer’s statement').fill('My father is the subject of this report.');
  await page.getByRole('button', { name: 'Build report on this device' }).click();
  const report = page.locator('#report-preview');
  await expect(report).toContainText('NHS Continuing Healthcare');
  await expect(report).toContainText('Helped Dad dress for 30 minutes.');
  await expect(report).toContainText('Date of care unknown');
  await expect(report).toContainText('My father is the subject of this report.');
  await expect(report).not.toContainText('Helped a neighbour.');
  await page.emulateMedia({ media: 'print' });
  await expect(report).toBeVisible();
  await expect(page.locator('#report-form')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.getByLabel('Carer’s statement').fill('Statement changed.');
  await expect(report).toBeHidden();
});

test('AI grouping sends selected evidence only and falls back when references are invalid', async ({ page }) => {
  await saveExampleLogs(page);
  let attempts = 0;
  await page.route('**/api/report', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } });
    attempts += 1;
    const { evidence } = route.request().postDataJSON();
    expect(evidence).toEqual([{
      ref: 'E1', care: 'Helped Dad dress for 30 minutes.', context: '', occurredOn: '2026-12-01', capturedOn: '2026-12-01',
    }]);
    return route.fulfill({
      json: { version: 1, grouping: { activities: [attempts === 1 ? 'E1.care' : 'E2.care'], timings: [] } },
    });
  });
  await page.goto('/report.html');
  await page.getByLabel('Who is the report for?').selectOption('allowance');
  await page.getByRole('checkbox', { name: /Helped a neighbour/ }).uncheck();
  const group = page.getByRole('button', { name: 'Group entries with AI' });
  await group.click();
  await expect(page.getByRole('heading', { name: 'Selected evidence by topic' })).toBeVisible();
  await group.click();
  await expect(page.getByRole('status')).toContainText('AI grouping is unavailable');
  await expect(page.getByRole('heading', { name: 'Source diary' })).toBeVisible();
});

test('includes optional synthetic device signals in the report without sending them to AI grouping', async ({ page }) => {
  await page.route('**/api/session', (route) => route.fulfill({ json: { token: 'demo-token', userId: 'carer-1' } }));
  await page.route('**/api/biometrics', (route) => route.fulfill({
    json: {
      sources: ['oura'],
      features: { sleep: { debt7: 1081 }, heart: { restingHrDelta: 4.3, hrvRatio: 0.78 }, activity: { stepsDeltaPct: -18 } },
    },
  }));
  let aiPayload = null;
  await page.route('**/api/report', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } });
    aiPayload = route.request().postDataJSON();
    return route.fulfill({ json: { version: 1, grouping: { activities: ['E1.care'], timings: [] } } });
  });
  await saveExampleLogs(page);
  await page.goto('/report.html');
  const includeToggle = page.getByLabel('Include device signals');
  await expect(includeToggle).toBeVisible();
  await expect(includeToggle).toBeChecked();
  await page.getByLabel('Who is the report for?').selectOption('allowance');
  await page.getByRole('checkbox', { name: /Helped a neighbour/ }).uncheck();
  await page.getByRole('button', { name: 'Group entries with AI' }).click();
  const report = page.locator('#report-preview');
  await expect(report).toContainText('Device signals (synthetic demo data)');
  await expect(report).toContainText('18h 01m below target');
  await expect(report).toContainText('not a clinical measurement');
  expect(Object.keys(aiPayload).sort()).toEqual(['evidence', 'route', 'version']);
  expect(JSON.stringify(aiPayload)).not.toContain('18h 01m');

  await includeToggle.uncheck();
  await page.getByRole('button', { name: 'Build report on this device' }).click();
  await expect(report).not.toContainText('Device signals (synthetic demo data)');
});
