import { expect, test } from '@playwright/test';

// The demo opens with a seeded fictional diary; most tests want an empty one.
test.beforeEach(async ({ page }, info) => {
  if (info.title.includes('seeded')) return;
  await page.addInitScript(() => { try { localStorage.setItem('carewell.seeded.carer-1', '1'); } catch {} });
});

async function startDemo(page) {
  await page.goto('/');
  await page.locator('#hero-demo').click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();
}

async function openScreen(page, name) {
  await page.evaluate((screen) => { location.hash = `#/${screen}`; }, name);
  await expect(page.locator(`.screen[data-screen="${name}"]`)).toBeVisible();
}

async function openCheckIn(page) {
  await openScreen(page, 'checkin');
  await expect(page.getByRole('heading', { name: 'How has today been?' })).toBeVisible();
}

async function send(page, message) {
  await page.getByLabel('Your message').fill(message);
  const button = page.locator('#conversation button[type="submit"]');
  await button.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await button.click();
}

async function endCheckIn(page) {
  const button = page.getByRole('button', { name: 'End check-in' });
  await expect(button).toBeVisible();
  await button.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await button.click();
}

test('opens as a PWA shell and preserves an edited check-in across reloads', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('#hero-demo')).toBeVisible();
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  await expect(page.getByRole('link', { name: 'Carewell home' }).first()).toBeVisible();

  await startDemo(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await openCheckIn(page);
  await expect(page.getByRole('button', { name: 'Read aloud' })).toBeVisible();

  await send(page, 'I was up twice with Dad last night.');
  await expect(page.locator('.carewell').last()).toContainText('affected your sleep');
  await expect(page.locator('.carer').last()).toContainText('up twice with Dad');
  await send(page, 'Three nights this week.');
  await endCheckIn(page);
  await expect(page.locator('.carewell').last()).toContainText('Here’s what I heard.');
  await page.getByRole('button', { name: 'Change something' }).click();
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
  await expect(page.getByRole('status').first()).toContainText('Care log saved on this device');

  const verifyLog = async () => {
    await openScreen(page, 'home');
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
  const [record] = await page.evaluate(async () => {
    const storage = await import('/storage.mjs');
    storage.useStore('carer-1');
    return storage.readLogs();
  });
  expect(record).toMatchObject({
    care: 'Helped Dad twice overnight.',
    context: 'Three nights this week.',
    occurredOn,
    savedAt,
    factors: ['sleep_disrupted'],
    safetyFlags: [],
  });
  await openCheckIn(page);
  await send(page, 'Dad needed help again.');
  await expect(page.locator('.carewell').last()).toContainText('disrupted sleep');
  const href = await page.getByRole('link', { name: 'View related care log' }).getAttribute('href');
  await expect(page.locator(href)).toContainText('Helped Dad twice overnight.');

  await context.setOffline(true);
  await page.reload();
  expect(await verifyLog()).toBe(savedAt);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete log' }).click();
  await expect(page.locator('#logs article')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#logs article')).toHaveCount(0);
});

test('links a confirmed repeat occurrence and remembers carer profile and voice settings', async ({ page }) => {
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () => [
      { voiceURI: 'george', name: 'Microsoft George', lang: 'en-GB', localService: true },
      { voiceURI: 'sonia', name: 'Microsoft Sonia', lang: 'en-GB', localService: true },
    ];
  });
  await startDemo(page);
  await openCheckIn(page);
  await page.getByText('Voice settings', { exact: true }).click();
  await expect(page.getByLabel('On-device voice')).toHaveValue('sonia');

  await page.getByText('About you', { exact: true }).click();
  await page.getByLabel('Preferred name').fill('Sam');
  await page.getByLabel('Anything Carewell should know about your caring role?').fill('I care for Dad.');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.locator('.carewell').first()).toContainText('Hi Sam.');

  const earlierId = await page.evaluate(async () => {
    const { createLog } = await import('/conversation.mjs');
    const storage = await import('/storage.mjs');
    storage.useStore('carer-1');
    const log = createLog({ care: 'Dad was up five times during the night.', context: 'Tired.', factors: ['sleep_disrupted'] });
    await storage.saveLog(log);
    return log.id;
  });
  await page.reload();
  await openCheckIn(page);
  await expect(page.locator('.carewell').first()).toContainText('Hi Sam.');

  await send(page, 'I was up again last night from 4 am until 5 am.');
  await expect(page.locator('.carewell').last()).toContainText('Was this a similar situation');
  await send(page, 'Same as last time. Dad needed help getting back to bed.');
  await endCheckIn(page);
  await expect(page.locator('.carewell').last()).toContainText('link this as a repeat');
  await page.locator('#save-recap').click();

  await openScreen(page, 'home');
  const link = page.getByRole('link', { name: 'View earlier care log' });
  await expect(link).toHaveAttribute('href', `#log-${earlierId}`);
});

test('a confirmed safety flag overrides the weekly work-impact rule', async ({ page }) => {
  await startDemo(page);
  await openCheckIn(page);
  await send(page, 'I had to leave work early to help Dad.');
  await send(page, 'My plans changed at short notice.');
  await endCheckIn(page);
  await page.getByRole('button', { name: 'Change something' }).click();
  await page.getByRole('checkbox', { name: 'Caring unexpectedly affected my work or study' }).check();
  await page.getByRole('checkbox', { name: 'The person I care for may be in danger now' }).check();
  await expect(page.getByRole('alert')).toContainText('immediate danger');
  await page.getByRole('button', { name: 'Save log' }).click();
  await openScreen(page, 'home');
  await expect(page.locator('#logs article')).toContainText('Needs help now');
  const [record] = await page.evaluate(async () => {
    const storage = await import('/storage.mjs');
    storage.useStore('carer-1');
    return storage.readLogs();
  });
  expect(record).toMatchObject({
    factors: ['unplanned_work_impact'],
    safetyFlags: ['recipient_at_risk'],
    tier: { code: 'red', rule: 'R1' },
  });
});

test('sets a support boundary and keeps unapproved drafts out of history', async ({ page }) => {
  await startDemo(page);
  await openCheckIn(page);
  await send(page, 'What dose of medication should I give Dad?');
  await expect(page.locator('.carewell').last()).toContainText('ask a qualified health professional');
  await expect(page.getByRole('heading', { name: 'Review your care log' })).toBeHidden();

  await send(page, 'I juggled caring around my work shift.');
  await expect(page.locator('.carewell').last()).toContainText('fitting care around work');
  await send(page, 'It made the morning feel rushed.');
  await endCheckIn(page);
  await page.getByRole('button', { name: 'Change something' }).click();
  await expect(page.getByLabel('What happened')).toHaveValue('I juggled caring around my work shift.');
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await page.reload();
  await openScreen(page, 'home');
  await expect(page.locator('#logs article')).toHaveCount(0);
});

test('uses live suggestions while saving only signals the carer confirms', async ({ page }) => {
  const sent = [];
  await page.route('**/api/conversation', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } });
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { topic: 'breaks', medicalRequest: false, factors: ['no_recent_break'], safetyFlags: [] } });
  });
  await page.goto('/?live=1');
  await page.locator('#hero-demo').click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();
  await openCheckIn(page);
  await expect(page.locator('#conversation-mode')).toContainText('Smart reading on');
  await send(page, "I've been covering care for Dad.");
  await expect(page.locator('.carewell').last()).toContainText('time to yourself');
  await expect(page.locator('.carewell').last()).toContainText('Smart reading used');
  await send(page, "It's been a few weeks.");
  await endCheckIn(page);
  await page.getByRole('button', { name: 'Change something' }).click();
  await expect(page.locator('#signal-suggestions')).toContainText(/no recent break/);
  const factor = page.getByRole('checkbox', { name: /I haven.t had a break from caring recently/ });
  await expect(factor).not.toBeChecked();
  await factor.check();
  await page.getByRole('button', { name: 'Save log' }).click();
  await openScreen(page, 'home');
  await expect(page.locator('#logs article')).toContainText('Stretched');
  expect(sent).toHaveLength(2);
  expect(sent[1].messages.map(({ role }) => role)).toEqual(['user', 'assistant', 'user']);
});

test('asks the carer to confirm or dismiss a suggested safety concern before saving', async ({ page }) => {
  await page.route('**/api/conversation', (route) => route.fulfill({
    json: route.request().method() === 'GET'
      ? { enabled: true }
      : { topic: 'incident', medicalRequest: false, factors: [], safetyFlags: ['recipient_at_risk'] },
  }));
  await page.goto('/?live=1');
  await page.locator('#hero-demo').click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();
  await openCheckIn(page);
  await expect(page.locator('#conversation-mode')).toContainText('Smart reading on');
  await send(page, 'I am worried about Dad.');
  await endCheckIn(page);
  await expect(page.locator('#save-recap')).toBeHidden();
  await page.getByRole('button', { name: 'Review safety concern' }).click();
  const review = page.getByRole('checkbox', { name: /I have reviewed the suggested safety concerns/ });
  await expect(review).toBeVisible();
  await page.locator('#log-form button[type="submit"]').click();
  await expect(page.locator('#logs article')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'The person I care for may be in danger now' }).check();
  await expect(review).toBeHidden();
  await page.locator('#log-form button[type="submit"]').click();
  await openScreen(page, 'home');
  await expect(page.locator('#logs article')).toContainText('Needs help now');
});

test('shows Oura as Connected on Profile when active and updates newly connected providers', async ({ page }) => {
  let activeSources = ['oura'];
  await page.route('**/api/session', (route) => route.fulfill({ json: { token: 'demo-token', userId: 'carer-1' } }));
  await page.route('**/api/providers', (route) => route.fulfill({
    json: {
      providers: [
        { id: 'oura', name: 'Oura Ring', mode: 'mock' },
        { id: 'withings', name: 'Withings', mode: 'mock' },
        { id: 'apple-health', name: 'Apple Health', mode: 'none' },
      ],
    },
  }));
  await page.route('**/api/biometrics', (route) => route.fulfill({
    json: { sources: activeSources, features: { sleep: { debt7: 600 } } },
  }));
  await page.route('**/api/connect/withings', (route) => {
    activeSources = ['oura', 'withings'];
    return route.fulfill({ json: { connected: true } });
  });

  await startDemo(page);
  await openScreen(page, 'profile');
  const ouraRow = page.locator('.device[data-provider="oura"]');
  await expect(ouraRow).toContainText('Connected');
  await expect(ouraRow.getByRole('button', { name: 'Connect' })).toHaveCount(0);

  const withingsRow = page.locator('.device[data-provider="withings"]');
  await expect(withingsRow.getByRole('button', { name: 'Connect' })).toBeVisible();
  await withingsRow.getByRole('button', { name: 'Connect' }).click();
  await expect(withingsRow).toContainText('Connected');
  await expect(withingsRow.getByRole('button', { name: 'Connect' })).toHaveCount(0);
});

test('creates a passwordless account, survives reloads and signs out to the landing page', async ({ page }) => {
  await page.goto('/');
  await page.locator('#hero-create').click();
  await page.getByLabel('Your name').fill('Nina Alvarez');
  await page.getByLabel('Email').fill('nina@example.com');
  await page.getByRole('checkbox', { name: /I understand Carewell is a wellbeing tool/ }).check();
  await page.getByRole('button', { name: 'Create my account' }).click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();
  await expect(page.locator('#greeting')).toContainText('Nina');

  await page.reload();
  await expect(page.locator('#returning')).toContainText('Nina');
  await page.locator('#returning-continue').click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();

  await openScreen(page, 'profile');
  await expect(page.locator('#profile-name')).toHaveText('Nina Alvarez');
  await expect(page.locator('#profile-email')).toHaveText('nina@example.com');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('#hero-demo')).toBeVisible();
  await expect(page.locator('#returning')).toContainText('Nina');

  await page.locator('#returning-continue').click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();
});

test('the seeded demo diary gives Home and the report a first-run picture, and the sample chip drafts a pre-ticked log', async ({ page }) => {
  await startDemo(page);
  await expect(page.locator('#logs article')).toHaveCount(5);
  await expect(page.locator('#tier-label')).not.toHaveText(/Steady|No check-in yet/);
  await openCheckIn(page);
  await page.getByRole('button', { name: 'A rough night' }).click();
  await page.locator('#conversation button[type="submit"]').click();
  await send(page, 'It has been a few days now.');
  await endCheckIn(page);
  await expect(page.locator('.carewell').last()).toContainText('Here’s what I heard.');
  await page.getByRole('button', { name: 'Change something' }).click();
  await expect(page.getByRole('checkbox', { name: 'My sleep has been broken or poor' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Caring unexpectedly affected my work or study' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Something went wrong for the person I care for' })).toBeChecked();
  await expect(page.getByLabel('Date of care')).not.toHaveValue('');
});
