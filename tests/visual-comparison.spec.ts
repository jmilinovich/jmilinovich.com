import { test, expect, type Page, type Locator } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE = process.env.TEST_URL || 'http://localhost:4321';
const SCREENSHOT_DIR = path.join(__dirname, '..', 'screenshots');

// Ensure screenshot dir exists
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

// ────────────────────────────────────────────────────────────
// Helper: extract computed styles from an element
// ────────────────────────────────────────────────────────────
async function getStyles(locator: Locator, properties: string[]) {
  return locator.evaluate((el, props) => {
    const cs = window.getComputedStyle(el);
    const result: Record<string, string> = {};
    for (const p of props) {
      result[p] = cs.getPropertyValue(p);
    }
    return result;
  }, properties);
}

// ────────────────────────────────────────────────────────────
// Screenshots: capture every page for visual review
// ────────────────────────────────────────────────────────────
const allPages = [
  { name: 'home', path: '/' },
  
  { name: 'writing', path: '/writing' },
  { name: 'talks', path: '/talks' },
  { name: 'projects', path: '/projects' },
  { name: 'art', path: '/art' },
  { name: 'art-piece', path: '/art/maelstrom' },
  { name: 'permission', path: '/art/permission' },
];

test.describe('Screenshots', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const p of allPages) {
    test(`screenshot: ${p.name}`, async ({ page }) => {
      await page.goto(`${BASE}${p.path}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${p.name}.png`),
        fullPage: true,
      });
    });
  }

  test('screenshot: blog post', async ({ page }) => {
    await page.goto(`${BASE}/writing/the-agentic-web`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'blog-post.png'),
      fullPage: true,
    });
  });
});

// ────────────────────────────────────────────────────────────
// Self-consistency: same patterns look the same across pages
// ────────────────────────────────────────────────────────────
test.describe('Self-consistency across pages', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  const styleProps = ['font-family', 'font-size', 'font-weight', 'color', 'line-height', 'letter-spacing'];

  test('page headings (h1) have consistent styling across section pages', async ({ page }) => {
    const headingStyles: Record<string, Record<string, string>> = {};

    for (const p of ['home', 'writing', 'talks', 'projects', 'art']) {
      await page.goto(`${BASE}/${p}`, { waitUntil: 'networkidle' });
      const h1 = page.locator('main h1').first();
      headingStyles[p] = await getStyles(h1, styleProps);
    }

    // All section h1s should match
    const reference = headingStyles['home'];
    for (const [pageName, styles] of Object.entries(headingStyles)) {
      for (const prop of styleProps) {
        expect(styles[prop], `h1 ${prop} on /${pageName} vs /home`).toBe(reference[prop]);
      }
    }
  });

  test('list item titles have consistent styling: writing vs talks', async ({ page }) => {
    // Writing page: PostCard titles (a.row-title)
    await page.goto(`${BASE}/writing`, { waitUntil: 'networkidle' });
    const writingTitle = page.locator('.row-title').first();
    const writingStyles = await getStyles(writingTitle, ['font-size', 'line-height']);

    // Talks page: talk item links
    await page.goto(`${BASE}/talks`, { waitUntil: 'networkidle' });
    const talkTitle = page.locator('.talk-item a').first();
    const talkStyles = await getStyles(talkTitle, ['font-size', 'line-height']);

    // Font size and line height should match
    expect(talkStyles['font-size'], 'talk title font-size should match writing title').toBe(writingStyles['font-size']);
    expect(talkStyles['line-height'], 'talk title line-height should match writing title').toBe(writingStyles['line-height']);
  });

  test('list item dates have consistent styling: writing vs talks', async ({ page }) => {
    const dateProps = ['font-size', 'color'];

    await page.goto(`${BASE}/writing`, { waitUntil: 'networkidle' });
    const writingDate = page.locator('.row-date').first();
    const writingStyles = await getStyles(writingDate, dateProps);

    await page.goto(`${BASE}/talks`, { waitUntil: 'networkidle' });
    const talkDate = page.locator('.talk-date').first();
    const talkStyles = await getStyles(talkDate, dateProps);

    for (const prop of dateProps) {
      expect(talkStyles[prop], `talk date ${prop} should match writing date`).toBe(writingStyles[prop]);
    }
  });

  test('list item spacing is consistent: writing vs talks', async ({ page }) => {
    // Rows are spaced by padding; margin is included so a stray one still fails
    const spacingProps = ['padding-top', 'padding-bottom', 'margin-top', 'margin-bottom'];

    await page.goto(`${BASE}/writing`, { waitUntil: 'networkidle' });
    const writingCard = page.locator('.row').first();
    const writingSpacing = await getStyles(writingCard, spacingProps);

    await page.goto(`${BASE}/talks`, { waitUntil: 'networkidle' });
    const talkItem = page.locator('.talk-item').first();
    const talkSpacing = await getStyles(talkItem, spacingProps);

    for (const prop of spacingProps) {
      expect(talkSpacing[prop], `talk item ${prop} should match writing row`).toBe(writingSpacing[prop]);
    }
  });

  test('content link colors are consistent across pages', async ({ page }) => {
    const linkColors: Record<string, string> = {};

    // Writing page links
    await page.goto(`${BASE}/writing`, { waitUntil: 'networkidle' });
    const writingLink = page.locator('.row-title').first();
    linkColors['writing'] = (await getStyles(writingLink, ['color']))['color'];

    // Talks page links
    await page.goto(`${BASE}/talks`, { waitUntil: 'networkidle' });
    const talkLink = page.locator('.talk-item a').first();
    linkColors['talks'] = (await getStyles(talkLink, ['color']))['color'];

    // All content links should match
    expect(linkColors['talks'], 'talk link color should match writing link color').toBe(linkColors['writing']);
  });

  test('nav links use consistent font across all pages', async ({ page }) => {
    const navFonts: Record<string, string> = {};

    for (const p of allPages) {
      await page.goto(`${BASE}${p.path}`, { waitUntil: 'networkidle' });
      const navLink = page.locator('.nav-link').first();
      navFonts[p.name] = (await getStyles(navLink, ['font-family']))['font-family'];
    }

    // All nav links should use the same font family
    const reference = navFonts['home'];
    for (const [pageName, font] of Object.entries(navFonts)) {
      expect(font, `nav font-family on ${pageName} vs home`).toBe(reference);
    }
  });

  test('body text uses Source Serif on all pages', async ({ page }) => {
    for (const p of allPages) {
      await page.goto(`${BASE}${p.path}`, { waitUntil: 'networkidle' });
      const body = page.locator('body');
      const styles = await getStyles(body, ['font-family']);
      expect(styles['font-family'], `body font on ${p.name}`).toContain('Source Serif');
    }
  });

  test('no page uses Space Grotesk or Inter in rendered styles', async ({ page }) => {
    for (const p of allPages) {
      await page.goto(`${BASE}${p.path}`, { waitUntil: 'networkidle' });
      const html = await page.content();
      expect(html, `${p.name} should not reference Space Grotesk`).not.toContain('Space Grotesk');
      expect(html, `${p.name} should not reference Inter font`).not.toContain("'Inter'");
    }
  });
});

// ────────────────────────────────────────────────────────────
// List structure consistency
// ────────────────────────────────────────────────────────────
test.describe('List structure consistency', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('writing and talks use consistent list item pattern', async ({ page }) => {
    // Writing: each .row should have a title and date
    await page.goto(`${BASE}/writing`, { waitUntil: 'networkidle' });
    const writingItems = page.locator('.row');
    const writingCount = await writingItems.count();
    expect(writingCount, 'writing should have rows').toBeGreaterThan(0);

    const firstWriting = writingItems.first();
    await expect(firstWriting.locator('.row-title')).toBeVisible();
    await expect(firstWriting.locator('.row-date')).toBeVisible();

    // Talks: each .talk-item should have a link and date
    await page.goto(`${BASE}/talks`, { waitUntil: 'networkidle' });
    const talkItems = page.locator('.talk-item');
    const talkCount = await talkItems.count();
    expect(talkCount, 'talks should have talk items').toBeGreaterThan(0);

    const firstTalk = talkItems.first();
    await expect(firstTalk.locator('a')).toBeVisible();
    await expect(firstTalk.locator('.talk-date')).toBeVisible();
  });

  // The attribution on /projects is load-bearing, not decorative: a bare product name
  // like "Canva AI" on a personal projects page reads as a claim to have authored it.
  // DESIGN.md §The projects page makes the role line a hard rule; this is the gate.
  test('every "With teams" project states a sourced role', async ({ page }) => {
    await page.goto(`${BASE}/projects`, { waitUntil: 'networkidle' });

    const items = page.locator('.band[data-band="With teams"] .project-item');
    const count = await items.count();
    expect(count, 'the With teams band should have rows').toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const item = items.nth(i);
      const name = (await item.locator('.project-name').textContent())?.trim();
      const meta = item.locator('.project-meta');
      await expect(meta, `${name} should have a provenance line`).toHaveCount(1);
      // `company · role`, lowercase, before any secondary link
      const text = (await meta.textContent())?.trim() ?? '';
      expect(text, `${name} should open with "company · role"`).toMatch(/^[a-z][a-z.\-]* · \S/);
    }
  });

  test('every project row has a name and a date', async ({ page }) => {
    await page.goto(`${BASE}/projects`, { waitUntil: 'networkidle' });

    const items = page.locator('.project-item');
    const count = await items.count();
    expect(count, 'projects page should have rows').toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      await expect(items.nth(i).locator('.project-name')).toHaveCount(1);
      await expect(items.nth(i).locator('.project-date')).toHaveCount(1);
    }
  });

  // Star counts were removed 2026-08-03 — they are a scoreboard, which DESIGN.md bans.
  test('projects page shows no star counts', async ({ page }) => {
    await page.goto(`${BASE}/projects`, { waitUntil: 'networkidle' });
    const main = (await page.locator('main').textContent()) ?? '';
    expect(main, 'no star glyph on /projects').not.toContain('★');
    // the old markup rendered the star via `.project-stars::before`, which textContent misses
    const html = await page.content();
    expect(html, 'no star-count element on /projects').not.toContain('project-stars');
  });

  test('all pages render without errors', async ({ page }) => {
    for (const p of allPages) {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.goto(`${BASE}${p.path}`, { waitUntil: 'networkidle' });
      expect(errors, `${p.name} should have no JS errors`).toEqual([]);
    }
  });

  test('all post links resolve to valid pages', async ({ page }) => {
    await page.goto(`${BASE}/writing`, { waitUntil: 'networkidle' });
    const hrefs = await page.locator('.row-title').evaluateAll(
      (els) => els.map((el) => el.getAttribute('href'))
    );
    // An empty list would skip the loop and pass without checking anything
    expect(hrefs.length, 'writing should link to essays').toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(href, 'essay link should point into /writing/').toMatch(/^\/writing\/./);
      const response = await page.request.get(`${BASE}${href}`);
      expect(response.status(), `${href} should return 200`).toBe(200);
    }
  });

  test('no broken images on key pages', async ({ page }) => {
    for (const p of ['/writing/the-agentic-web', '/writing/the-great-acceleration', '/', '/art']) {
      await page.goto(`${BASE}${p}`, { waitUntil: 'networkidle' });
      const images = await page.locator('img').all();
      for (const img of images) {
        const naturalWidth = await img.evaluate((el: HTMLImageElement) => el.naturalWidth);
        const src = await img.getAttribute('src');
        expect(naturalWidth, `image ${src} on ${p} should load`).toBeGreaterThan(0);
      }
    }
  });

  test('Permission: the plot, seeded replay and Generate share one geometry', async ({ page }) => {
    const url = `${BASE}/art/permission`;
    const drawing = page.locator('.sheet svg');
    const paths = () => drawing.locator('path').evaluateAll(nodes => nodes.map(node => node.getAttribute('d')));
    await page.goto(url);
    await expect(drawing).toHaveAttribute('width', '14in');
    await expect(drawing).toHaveAttribute('height', '11in');
    await expect(drawing).toHaveAttribute('viewBox', '0 0 355.6 279.4');
    await expect(drawing.locator('g')).toHaveAttribute('stroke-width', '0.45');
    const plot = await paths();
    expect(plot).toHaveLength(167);

    const comparison = page.locator('[data-compare]');
    await comparison.click();
    await expect(comparison).toHaveText('Restore decision');
    await expect(page.locator('.caption')).toContainText('decision on line 161 removed · 167 lines in chain');
    const alternate = await paths();
    expect(alternate).not.toEqual(plot);
    await page.reload();
    await expect(comparison).toHaveAttribute('aria-pressed', 'true');
    expect(await paths()).toEqual(alternate);
    await comparison.click();
    await expect(comparison).toHaveText('Remove one decision');
    expect(await paths()).toEqual(plot);

    await page.goto(`${url}?seed=20`);
    await expect(page.locator('.caption')).toContainText('seed 20 · 167 lines · 12 starting decisions · drawn in');
    expect(await paths()).toEqual(plot);

    await page.click('[data-generate]');
    await expect(page.locator('.caption')).not.toContainText('seed 20 ·');
    await expect(page).toHaveURL(/[?&]seed=\d+/);
    const generated = await paths();
    await page.reload();
    await expect(page.locator('.caption')).toContainText('drawn in');
    expect(await paths()).toEqual(generated);
  });

  // The art page's generator contract (DESIGN.md §The art section): a piece opens on its own
  // drawing, Generate draws a new one, toggles hide parts of whichever drawing is showing, and a
  // ?seed= link brings the same one back. 18,348 cells is what bantam's build.py makes of 64174.
  test('art piece: toggles, Generate and ?seed= replay', async ({ page }) => {
    await page.goto(`${BASE}/art/maelstrom`, { waitUntil: 'networkidle' });
    await expect(page.locator('.caption')).toContainText('seed 64174');
    await expect(page.locator('#solution')).toBeVisible();

    await page.click('[data-toggle="solution"]');
    await expect(page.locator('#solution')).toBeHidden();
    await expect(page.locator('[data-toggle="solution"]')).toHaveText('Show solution');

    await page.click('[data-generate]');
    await expect(page.locator('.caption')).toContainText('drawn in');
    await expect(page).toHaveURL(/[?&]seed=\d+/);
    await expect(page.locator('#solution'), 'a new maze keeps the reader\'s toggle').toBeHidden();

    await page.goto(`${BASE}/art/maelstrom?seed=64174`, { waitUntil: 'networkidle' });
    await expect(page.locator('.caption')).toContainText('seed 64174 · 35 whorls · 18,348 cells');
  });
});
