import { expect, test } from '@playwright/test';

async function startDemo(page) {
  await page.goto('/');
  await page.locator('#hero-demo').click();
  await expect(page.getByRole('heading', { name: 'Your week, in one place.' })).toBeVisible();
}

test('speaks agent replies when voice is available, including typed notes', async ({ page }) => {
  const spoken = [];
  await page.route('**/api/voice**', async (route) => {
    const request = route.request();
    const url = request.url();
    if (request.method() === 'GET') return route.fulfill({ json: { enabled: true } });
    if (url.includes('kind=tts')) {
      spoken.push(request.postDataJSON());
      return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: '' });
    }
    if (url.includes('kind=stt')) return route.fulfill({ json: { text: 'I was up all night with Dad.' } });
    return route.fulfill({ status: 400, json: { error: 'unknown' } });
  });

  await startDemo(page);
  await page.locator('.bottom-nav [data-nav="checkin"]').click();
  await expect(page.locator('#voice-bar')).toBeVisible();
  await expect(page.locator('#voice-replies')).toBeChecked();

  await page.getByLabel('Your message').fill('I was up all night with Dad.');
  const send = page.getByRole('button', { name: 'Send', exact: true });
  await send.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await send.click();

  await expect.poll(() => spoken.length).toBeGreaterThan(0);
  expect(spoken[0].text.length).toBeGreaterThan(10);

  await page.locator('#voice-replies').uncheck();
  const before = spoken.length;
  await page.getByLabel('Your message').fill('And I missed a shift.');
  await send.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await send.click();
  await page.waitForTimeout(800);
  expect(spoken.length).toBe(before);
});
