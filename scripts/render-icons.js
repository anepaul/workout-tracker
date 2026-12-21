// Render icons/icon.svg to the PNG sizes the app uses. Run from the project root: npm run build:icons
const { chromium } = require('@playwright/test');
const fs = require('fs');
(async () => {
  const svg = fs.readFileSync('icons/icon.svg', 'utf8');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const render = async (file, size, inset = 0) => {
    await page.setViewportSize({ width: size, height: size });
    // Maskable icons keep the art inside the middle 80%.
    await page.setContent(`<html><body style="margin:0;background:#0B0420"><div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">
      <div style="width:${size - inset * 2}px;height:${size - inset * 2}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></div></body></html>`);
    await page.screenshot({ path: file, omitBackground: false });
  };
  await render('icons/icon-512.png', 512);
  await render('icons/icon-192.png', 192);
  await render('icons/apple-touch-icon.png', 180);
  await render('icons/favicon-48.png', 48);
  await render('icons/icon-maskable-512.png', 512, 51);
  await browser.close();
})();
