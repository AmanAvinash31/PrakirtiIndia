import { test, expect } from '@playwright/test'
const paths = [
  '/',
  '/map',
  '/air-monitoring',
  '/water-monitoring',
  '/land-and-forests',
  '/forest-fires',
  '/natural-calamities',
  '/live-feeds',
  '/operations',
  '/review',
  '/insights',
  '/insights/forest',
  '/insights/water',
  '/insights/fire',
  '/insights/land',
  '/insights/vegetation',
  '/insights/air',
  '/about',
  '/projects',
  '/projects/tigers',
  '/projects/koladi',
  '/projects/rainforest',
  '/projects/ganga',
  '/projects/vcollect',
  '/projects/solar',
  '/get-involved',
  '/get-involved/report',
  '/get-involved/project',
  '/get-involved/volunteer',
  '/get-involved/observation',
  '/get-involved/status',
]
for (const width of [390, 820, 1280]) {
  test('route coverage at ' + width, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 200))
    })
    await page.setViewportSize({ width, height: 902 })
    for (const p of paths) {
      await page.goto(p)
      await expect(page.locator('h1').first(), p).toBeAttached()
      await expect(page.getByText('Page unavailable')).toHaveCount(0)
      if (await page.locator('.mapstage').count()) {
        await expect(page.locator('.maplibregl-canvas')).toBeAttached()
        await expect(page.locator('.mapbusy').first()).not.toBeVisible()
      }
      await page.waitForTimeout(200)
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth), p)
        .toBeLessThanOrEqual(width + 1)
    }
    expect(errors.slice(0, 5)).toEqual([])
  })
}
test('carousel, mobile menu, search and catalog', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Next landscape').click()
  await expect(page.getByText('Rishikesh, Uttarakhand')).toBeVisible()
  await page.getByLabel('Previous landscape').click()
  await page.getByLabel('State or union territory').first().selectOption('Kerala')
  await expect(page.locator('.overview h2')).toHaveText('Kerala')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByLabel('Search term').fill('Gujarat')
  await page.getByRole('link', { name: 'Gujarat' }).click()
  await expect(page.locator('.mapbox select').first()).toHaveValue('Gujarat')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Navigation', { exact: true }).click()
  await page.locator('.mobilelinks').getByText('Projects').click()
  await page.getByLabel('Category', { exact: true }).selectOption('Biodiversity')
  await expect(page.locator('.card')).toHaveCount(2)
  await page.locator('.card').first().click()
  await page.getByText('Register interest').click()
  await expect(page.locator('select[name=category]')).toHaveValue('Reviving the rainforest')
})
test('layers, controls, analytics and markers', async ({ page }) => {
  await page.goto('/map')
  await expect(page.locator('.mapbusy')).toHaveCount(0)
  await page.locator('[aria-label="Report year"]').selectOption('2021')
  await page.locator('[data-idle=true]').waitFor()
  await page.locator('.mapstage canvas').hover()
  await expect(page.locator('.mapstage canvas')).toHaveAttribute('title', /.+/)
  await page.locator('.mapstage canvas').click()
  await expect(page.getByLabel('State or union territory')).not.toHaveValue('')
  await page.getByLabel('Reset map').click()
  for (const layer of [
    'Air quality',
    'Water',
    'Vegetation',
    'Land degradation',
    'Forest fires',
    'Earthquakes',
    'Projects',
    'Air + fires',
    'Forest cover',
  ]) {
    const b = page.locator('.layers').getByText(layer, { exact: true })
    await b.click()
    await expect(b).toHaveAttribute('aria-pressed', 'true')
    if (layer !== 'Projects') await expect(page.locator('.recharts-surface').first()).toBeVisible()
    if (layer === 'Air quality') {
      await page.getByLabel('State or union territory').selectOption('Delhi')
      await page.getByLabel('Pollutant').selectOption('pm10')
      await page.getByLabel('Observation window').selectOption('1')
      await expect(page.locator('select[aria-label="District"] option').nth(1)).toBeAttached()
      await page.getByLabel('District').selectOption({ index: 1 })
      await page.getByLabel('District').selectOption('')
      await page.getByLabel('State or union territory').selectOption('')
    }
    if (layer === 'Forest fires') {
      await page.getByText('Heatmap', { exact: true }).click()
      await page.getByLabel('Next records').click()
      await page.locator('.tablebox button').first().click()
      await expect(page.locator('.detail')).toContainText('Confidence')
      await page.getByLabel('Close observation').click()
    }
  }
})
test('private receipts, four submissions, private uploads and moderation', async ({
  page,
  request,
}) => {
  for (const kind of ['report', 'observation', 'volunteer', 'project']) {
    await page.goto('/get-involved/' + kind)
    const form = page.locator('form')
    if (['volunteer', 'project'].includes(kind)) {
      await form.locator('[name=name]').fill('Test entry')
      await form.locator('[name=email]').fill('local@example.org')
    }
    if (kind === 'project') {
      await form.locator('[name=organisation]').fill('Test organisation')
      await form.locator('[name=url]').fill('https://example.org/')
    }
    if (kind === 'report')
      await form.locator('input[type=file]').setInputFiles('public/photos/air0.webp')
    await form.locator('[name=location]').fill('Pune, Maharashtra')
    await form.locator('textarea').fill('Test submission, isolated database only')
    await form.locator('button.btn').click()
    await expect(page.locator('.receipt')).toContainText('pending')
    const id = await page.locator('code').innerText()
    expect((await request.get('/api/moderate')).status()).toBe(403)
    if (kind === 'report') {
      await page.goto('/review')
      await page.locator('form input').fill('test-only-token')
      await page.getByText('Open review queue').click()
      await page.getByRole('button', { name: 'View evidence', exact: true }).click()
      await expect(page.getByAltText('Private submission evidence')).toBeVisible()
      await page.getByText('Verify', { exact: true }).click()
      await expect(page.getByText('Review recorded.', { exact: false })).toBeVisible()
    } else {
      const res = await request.post('/api/moderate', {
        data: { id, status: 'verified' },
        headers: { Authorization: 'Bearer test-only-token' },
      })
      expect(res.status()).toBe(200)
    }
    await page.goto('/get-involved/status')
    await page.locator('form input').fill(id)
    await page.locator('form button').click()
    await expect(page.locator('.receipt')).toContainText('verified')
  }
})
test('manual refresh with upstream records and cooldown', async ({ page }) => {
  await page.goto('/live-feeds')
  for (const name of ['USGS', 'NASA FIRMS', 'OpenAQ']) {
    const b = page.getByRole('button', { name: 'Refresh ' + name })
    await expect(b).toBeEnabled()
    await b.click()
    await expect(b).toBeEnabled({ timeout: 80000 })
    const item = b.locator('xpath=../..')
    await expect(item).toContainText('Refresh complete')
    await b.click()
    await expect(item).toContainText('available again')
  }
})
test('reduced motion, disconnected fallback and unavailable data', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/feed/**', (r) => r.abort())
  await page.goto('/')
  await expect(page.getByLabel('Play slideshow')).toBeVisible()
  await expect(page.getByText('11 sites', { exact: false }).first()).toBeAttached()
  await page.route('**/air.json.gz', (r) => r.abort())
  await page.goto('/air-monitoring')
  await expect(page.getByText('No matching observations.', { exact: false })).toBeVisible()
  await expect(page.getByText('Unable to load observations.', { exact: false })).toBeVisible()
})
test('combined overlays, keyboard controls and empty result', async ({ page }) => {
  await page.goto('/live-feeds')
  await page.getByLabel('OpenAQ · PM2.5').uncheck()
  await page.getByLabel('NASA FIRMS · VIIRS').uncheck()
  await expect(page.getByText('Layers hidden')).toBeVisible()
  await page.getByLabel('OpenAQ · PM2.5').check()
  await expect(page.locator('.summary')).toContainText('11 air sites')
  await page.getByLabel('Zoom in').click()
  await page.getByLabel('Zoom out').click()
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
