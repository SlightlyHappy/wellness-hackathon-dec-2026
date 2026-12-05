import { expect, test } from '@playwright/test';

async function send(page, message) {
  await page.getByLabel('Your message').fill(message);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
}

async function endCheckIn(page) {
  await page.getByRole('button', { name: 'End check-in', exact: true }).click();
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
  await endCheckIn(page);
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
  await expect(page.locator('.carewell').last()).toContainText('Was this a similar situation');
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

test('links a confirmed repeat on save and leaves a different incident unlinked', async ({ page }) => {
  await page.goto('/');
  const earlierId = await page.evaluate(async () => {
    const { createLog } = await import('/conversation.mjs');
    const { saveLog } = await import('/storage.mjs');
    const log = createLog({
      care: 'Dad was up five times during the night.',
      context: 'I was tired at work.',
      factors: ['sleep_disrupted'],
    });
    await saveLog(log);
    return log.id;
  });
  await page.reload();
  await send(page, 'I was up again last night from 4 am until 5 am.');
  await expect(page.locator('.carewell').last()).toContainText('disrupted sleep');
  await expect(page.locator('.carewell').last()).not.toContainText('Dad was up five times during the night.');
  await expect(page.locator('.carewell').last()).toContainText('Was this a similar situation');
  await expect(page.getByRole('button', { name: 'Similar situation', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Different situation', exact: true })).toHaveCount(0);
  await send(page, 'Same as last time. Dad needed help getting back to bed.');
  await endCheckIn(page);
  await expect(page.locator('.carewell').last()).toContainText('link this as a repeat');
  await page.getByRole('button', { name: 'Save log' }).click();
  await page.reload();
  const link = page.getByRole('link', { name: 'View earlier care log' });
  await expect(link).toHaveAttribute('href', `#log-${earlierId}`);

  await send(page, 'Dad was up again last night.');
  await send(page, 'Different situation. I was helping him pack for a trip this time.');
  await endCheckIn(page);
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'View earlier care log' })).toHaveCount(1);
});

test('a confirmed safety flag overrides the weekly work-impact rule', async ({ page }) => {
  await page.goto('/');
  await send(page, 'I had to leave work early to help Dad.');
  await send(page, 'My plans changed at short notice.');
  await endCheckIn(page);
  await page.getByRole('button', { name: 'Change something' }).click();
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
  await endCheckIn(page);
  await page.getByRole('button', { name: 'Change something' }).click();
  await expect(page.getByLabel('What happened')).toHaveValue('I juggled caring around my work shift.');
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await page.reload();
  await expect(page.locator('#logs article')).toHaveCount(0);
});

test('shows a live, categorised recap and saves it without opening the edit form', async ({ page }) => {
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
  await expect(page.locator('.carewell').last()).toContainText('OpenAI used');
  await send(page, 'It’s been a few weeks.');
  await expect(page.locator('.carewell').last()).toContainText('Is there anything else you’d like to add?');
  await endCheckIn(page);
  await expect(page.locator('.carewell').last()).toContainText('break from caring');
  await expect(page.getByRole('heading', { name: 'Edit your care log' })).toBeHidden();
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toContainText('Stretched');
  expect(sent).toHaveLength(2);
  expect(sent[1].messages.map(({ role }) => role)).toEqual(['user', 'assistant', 'user']);

  await page.reload();
  await expect(page.locator('#conversation-mode')).toContainText('Live demo');
  await send(page, 'Dad needed care again today.');
  await expect(page.getByRole('link', { name: 'View related care log' })).toBeVisible();
  expect(sent[2].messages).toEqual([{ role: 'user', content: 'Dad needed care again today.' }]);
  expect(sent[0].historyStatus).toBe('empty');
  expect(sent[2].historyStatus).toBe('matched');
  expect(sent[2].history).toEqual([{
    excerpt: 'I’ve been covering care for Dad. It’s been a few weeks.',
    occurredOn: null,
    loggedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  }]);
});

test('asks about recurrence before saving when a first-time check-in reveals an impact', async ({ page }) => {
  await page.route('**/api/conversation', (route) => route.fulfill({
    json: route.request().method() === 'GET'
      ? { enabled: true }
      : { topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted'], safetyFlags: [], ready: true, question: '' },
  }));
  await page.goto('/');
  await expect(page.locator('#conversation-mode')).toContainText('Live demo');
  await send(page, 'My father was up five times last night.');
  await send(page, 'I keep falling asleep at work.');
  await expect(page.locator('.carewell').last()).toContainText('has it happened before');
  await expect(page.getByRole('button', { name: 'Save log' })).toBeHidden();
  await send(page, 'Yes, twice this week.');
  await expect(page.locator('.carewell').last()).toContainText('Is there anything else you’d like to add?');
  await expect(page.getByRole('button', { name: 'Save log' })).toBeHidden();
  await send(page, 'Dad has an appointment on Monday.');
  await expect(page.locator('.carewell').last()).toContainText('I’ve added that');
  await expect(page.locator('.carewell').filter({ hasText: 'Is there anything else you’d like to add?' })).toHaveCount(1);
  await send(page, 'No, that’s all.');
  await expect(page.getByRole('button', { name: 'Save log' })).toBeVisible();
  await expect(page.locator('.carewell').last()).toContainText('twice this week');
  await expect(page.locator('.carewell').last()).toContainText('appointment on Monday');
});

test('remembers the local profile and keeps asking until the agent has enough detail', async ({ page }) => {
  const sent = [];
  await page.route('**/api/conversation', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } });
    sent.push(route.request().postDataJSON());
    const turn = sent.length;
    return route.fulfill({ json: {
      topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted'], safetyFlags: [],
      acknowledgement: 'That sounds tiring.',
      question: turn === 1 ? 'How often was your sleep interrupted?' : 'Who can share the overnight care with you?',
      ready: turn === 3, historyIndex: null,
      careSummary: 'Helped Dad overnight twice this week.',
      impactSummary: 'Sleep was disrupted. A sibling is taking over on Saturday.',
    } });
  });
  await page.goto('/');
  await page.getByText('About you', { exact: true }).click();
  await page.getByLabel('Preferred name').fill('Sam');
  await page.getByLabel('Anything Carewell should know about your caring role?').fill('I care for Dad.');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await page.reload();
  await expect(page.locator('.carewell').first()).toContainText('Hi Sam');
  await expect(page.locator('#conversation-mode')).toContainText('Live demo');
  await send(page, 'I had to help Dad overnight.');
  await expect(page.locator('.carewell').last()).toContainText('How often was your sleep interrupted?');
  await send(page, 'Twice this week.');
  await expect(page.locator('.carewell').last()).toContainText('Who can share the overnight care with you?');
  await send(page, 'My sister says she can take over on Saturday.');
  await endCheckIn(page);
  await expect(page.locator('.carewell').last()).toContainText('A sibling is taking over on Saturday.');
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toContainText('Saturday');
  expect(sent[2].profile).toEqual({ name: 'Sam', context: 'I care for Dad.' });
  expect(sent[2].messages).toHaveLength(5);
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
  await expect(page.locator('.carewell').last()).toContainText('immediate danger');
  await endCheckIn(page);
  await page.getByRole('button', { name: 'Review safety concern' }).click();
  const review = page.getByRole('checkbox', { name: 'I’ve reviewed the suggested safety concerns and none applies.' });
  await expect(review).toBeVisible();
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'The person I care for may be in danger now' }).check();
  await expect(review).toBeHidden();
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.locator('#logs article')).toContainText('Needs help now');
});

test('prefers a known local woman’s voice and allows another local voice to be selected', async ({ page }) => {
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () => [
      { voiceURI: 'george', name: 'Microsoft George', lang: 'en-GB', localService: true },
      { voiceURI: 'sonia', name: 'Microsoft Sonia', lang: 'en-GB', localService: true },
      { voiceURI: 'remote', name: 'British English Female', lang: 'en-GB', localService: false },
    ];
  });
  await page.goto('/');
  await page.getByText('Voice settings', { exact: true }).click();
  const voice = page.getByLabel('On-device voice');
  await expect(voice).toHaveValue('sonia');
  await expect(voice.locator('option')).toHaveCount(2);
  await voice.selectOption('george');
  await expect(voice).toHaveValue('george');
});
