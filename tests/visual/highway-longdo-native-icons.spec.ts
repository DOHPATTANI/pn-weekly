import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('Longdo controls paint one glyph without shrinking the tap area', async ({ page }) => {
  const css = await readFile(new URL('../../styles.css', import.meta.url), 'utf8');
  await page.setContent(`<style>
    .maplibregl-control-container button { width:29px;height:29px;margin:0;padding:0 }
    .maplibregl-ctrl-icon {display:block;width:100%;height:100%}
    .maplibregl-ctrl-icon,.maplibregl-ctrl-attrib-button {
      background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='29' height='29'%3E%3Ccircle cx='12' cy='12' r='6'/%3E%3C/svg%3E");
    }
    </style><main id="app"><div class="hw-map-frame"><div class="maplibregl-control-container">
      <button id="native" type="button" aria-label="Zoom in"><span class="maplibregl-ctrl-icon"></span></button>
      <button type="button" class="maplibregl-ctrl-attrib-button" aria-label="Attribution"></button>
    </div></div><button id="app-action" type="button">App action</button></main>`);
  await page.addStyleTag({ content: css });
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  const native = page.getByRole('button', { name: 'Zoom in' });
  const attrib = page.getByRole('button', { name: 'Attribution' });
  for (const glyph of [native.locator('.maplibregl-ctrl-icon'), attrib]) {
    await expect(glyph).toHaveCSS('background-repeat', touch ? 'no-repeat' : 'repeat');
    if (touch) await expect(glyph).toHaveCSS('background-position', '50% 50%');
  }
  if (touch) {
    for (const button of [native, attrib, page.locator('#app-action')]) {
      await expect(button).toHaveCSS('min-width', '44px');
      await expect(button).toHaveCSS('min-height', '44px');
    }
  }
  await native.evaluate(button => button.addEventListener('click', () => button.dataset.clicked = 'yes'));
  await native.click({ position: { x: touch ? 40 : 12, y: 12 } });
  await expect(native).toHaveAttribute('data-clicked', 'yes');
});
