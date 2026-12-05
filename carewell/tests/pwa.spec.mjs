import { expect, test } from '@playwright/test';

async function send(page, message) {
  await page.getByLabel('Your message').fill(message);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
}

test('opens as a PWA shell and preserves an edited check-in across reloads', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your care check-in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read aloud' })).toBeVisible();
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));

  await send(page, 'I was up twice with Dad last night.');
  await expect(page.locator('.carewell').last()).toContainText('affected your sleep');
  await expect(page.locator('.carer').last()).toContainText('up twice with Dad');
  await send(page, 'Three nights this week.');
  await expect(page.getByLabel('What happened')).toHaveValue('I was up twice with Dad last night.');
  await expect(page.getByLabel('How it affected you or anything to remember')).toHaveValue('Three nights this week.');
  await page.getByLabel('What happened').fill('Helped Dad twice overnight.');
  const { occurredOn, dateLabel } = await page.evaluate(async () => {
    const { localDay } = await import('/tier.mjs');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return {
      occurredOn: localDay(yesterday),
      dateLabel: yesterday.toLocaleDateString('en-GB', { dateStyle: 'long' }),
    };
  });
  await page.getByLabel('Date of care').fill(occurredOn);
  await page.getByRole('checkbox', { name: 'My sleep has been broken or poor' }).check();
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.getByRole('status')).toHaveText('Care log saved on this device.');

  const verifyLog = async () => {
    const log = page.locator('#logs article');
    await expect(log).toHaveCount(1);
    await expect(log.getByRole('heading')).toHaveText(dateLabel);
    await expect(log).toContainText('Helped Dad twice overnight.');
    await expect(log).toContainText('Three nights this week.');
    const savedAt = await log.locator('time').getAttribute('datetime');
    expect(Number.isFinite(Date.parse(savedAt))).toBe(true);
    expect(Math.abs(Date.now() - Date.parse(savedAt))).toBeLessThan(60_000);
    return savedAt;
  };
  const savedAt = await verifyLog();
  await page.reload();
  expect(await verifyLog()).toBe(savedAt);
  const [record] = await page.evaluate(async () => (await import('/storage.mjs')).readLogs());
  expect(record).toMatchObject({
    care: 'Helped Dad twice overnight.',
    context: 'Three nights this week.',
    occurredOn,
    savedAt,
    factors: ['sleep_disrupted'],
    safetyFlags: [],
  });
  await send(page, 'Dad needed help again.');
  await expect(page.locator('.carewell').last()).toContainText('logged something similar');
  const href = await page.getByRole('link', { name: 'View related care log' }).getAttribute('href');
  await expect(page.locator(href)).toContainText('Helped Dad twice overnight.');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your care check-in' })).toBeVisible();
  expect(await verifyLog()).toBe(savedAt);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete log' }).click();
  await expect(page.locator('#logs article')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#logs article')).toHaveCount(0);
});

test('a confirmed safety flag overrides the weekly work-impact rule', async ({ page }) => {
  await page.goto('/');
  await send(page, 'I had to leave work early to help Dad.');
  await send(page, 'My plans changed at short notice.');
  await page.getByRole('checkbox', { name: 'Caring unexpectedly affected my work or study' }).check();
  await page.getByRole('checkbox', { name: 'The person I care for may be in danger now' }).check();
  await expect(page.getByRole('alert')).toContainText('immediate danger');
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toContainText('Needs help now');
  const [record] = await page.evaluate(async () => (await import('/storage.mjs')).readLogs());
  expect(record).toMatchObject({
    factors: ['unplanned_work_impact'],
    safetyFlags: ['recipient_at_risk'],
    tier: { code: 'red', rule: 'R1' },
  });
});

test('sets a support boundary and keeps unapproved drafts out of history', async ({ page }) => {
  await page.goto('/');
  await send(page, 'What dose of medication should I give Dad?');
  await expect(page.locator('.carewell').last()).toContainText('ask a qualified health professional');
  await expect(page.getByRole('heading', { name: 'Review your care log' })).toBeHidden();

  await send(page, 'I juggled caring around my work shift.');
  await expect(page.locator('.carewell').last()).toContainText('fitting care around work');
  await send(page, 'It made the morning feel rushed.');
  await expect(page.getByLabel('What happened')).toHaveValue('I juggled caring around my work shift.');
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await page.reload();
  await expect(page.locator('#logs article')).toHaveCount(0);
});

test('uses live suggestions while saving only signals the carer confirms', async ({ page }) => {
  const sent = [];
  await page.route('**/api/conversation', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } });
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { topic: 'breaks', medicalRequest: false, factors: ['no_recent_break'], safetyFlags: [] } });
  });
  await page.goto('/');
  await expect(page.locator('#conversation-mode')).toContainText('Live demo');
  await send(page, 'I’ve been covering care for Dad.');
  await expect(page.locator('.carewell').last()).toContainText('time to yourself');
  await send(page, 'It’s been a few weeks.');
  await expect(page.locator('#signal-suggestions')).toContainText('I haven’t had a break');
  const factor = page.getByRole('checkbox', { name: 'I haven’t had a break from caring recently' });
  await expect(factor).not.toBeChecked();
  await factor.check();
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toContainText('Stretched');
  expect(sent).toHaveLength(2);
  expect(sent[1].messages.map(({ role }) => role)).toEqual(['user', 'assistant', 'user']);

  await page.reload();
  await expect(page.locator('#conversation-mode')).toContainText('Live demo');
  await send(page, 'Dad needed care again today.');
  await expect(page.getByRole('link', { name: 'View related care log' })).toBeVisible();
  expect(sent[2].messages).toEqual([{ role: 'user', content: 'Dad needed care again today.' }]);
  expect(sent[2].history).toEqual(['I’ve been covering care for Dad. It’s been a few weeks.']);
});

test('asks the carer to confirm or dismiss a suggested safety concern before saving', async ({ page }) => {
  await page.route('**/api/conversation', (route) => route.fulfill({
    json: route.request().method() === 'GET'
      ? { enabled: true }
      : { topic: 'incident', medicalRequest: false, factors: [], safetyFlags: ['recipient_at_risk'] },
  }));
  await page.goto('/');
  await expect(page.locator('#conversation-mode')).toContainText('Live demo');
  await send(page, 'I am worried about Dad.');
  const review = page.getByRole('checkbox', { name: 'I’ve reviewed the suggested safety concerns and none applies.' });
  await expect(review).toBeVisible();
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'The person I care for may be in danger now' }).check();
  await expect(review).toBeHidden();
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toContainText('Needs help now');
});
