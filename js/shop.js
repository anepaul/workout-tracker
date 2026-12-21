/* The shop: spend cash on cosmetics (docs/GAME.md, "Shop"). Purchases are stored; what's worn
   is the `equipped` setting. Never rename or reuse an item id: purchases point at them. */

const SHOP_KINDS = [
  { kind: 'theme', title: 'Themes', blurb: 'The sky behind the app.' },
  { kind: 'timerSound', title: 'Timer sounds', blurb: 'What plays when your rest is up.' },
  { kind: 'bannerStyle', title: 'Banner styles', blurb: 'How "Mission complete" lights up.' }
];

const SHOP_ITEMS = [
  { id: 'theme_sunset', kind: 'theme', name: 'Sunset Strip', price: 0, blurb: 'The original pink and orange sundown.', swatch: ['#1A0838', '#B0246F', '#FF7A45'] },
  { id: 'theme_midnight', kind: 'theme', name: 'Midnight Marina', price: 4000, blurb: 'Moonlight on the harbour, all cool blues.', swatch: ['#020618', '#0B3B6B', '#7FD3FF'] },
  { id: 'theme_toxic', kind: 'theme', name: 'Acid Rain', price: 8000, blurb: 'A green haze rolls over the grid.', swatch: ['#031208', '#0E5A2C', '#9DFF5C'] },
  { id: 'theme_inferno', kind: 'theme', name: 'Heatwave', price: 12000, blurb: 'Red sky, burning sun, hot asphalt.', swatch: ['#1A0204', '#7A0A12', '#FF5A1F'] },

  { id: 'sound_getaway', kind: 'timerSound', name: 'Getaway', price: 0, blurb: 'Two rising tones, twice.', sound: 'getaway' },
  { id: 'sound_siren', kind: 'timerSound', name: 'Siren Wail', price: 2500, blurb: 'Up, down, up. Time to move.', sound: 'siren' },
  { id: 'sound_arcade', kind: 'timerSound', name: 'Arcade Coin', price: 3000, blurb: 'A coin drops. Player one, go.', sound: 'arcade' },
  { id: 'sound_synthbell', kind: 'timerSound', name: 'Synth Bell', price: 3500, blurb: 'A soft chime over a low pad.', sound: 'synthbell' },

  { id: 'banner_neon', kind: 'bannerStyle', name: 'Neon Pink', price: 0, blurb: 'Hot pink tubes.', style: '' },
  { id: 'banner_gold', kind: 'bannerStyle', name: 'Gold Rush', price: 6000, blurb: 'Glowing gold, like a jackpot.', style: 'banner-gold' },
  { id: 'banner_chrome', kind: 'bannerStyle', name: 'Chrome', price: 6000, blurb: 'Polished chrome lettering.', style: 'banner-chrome' },
  { id: 'banner_ice', kind: 'bannerStyle', name: 'Ice Cold', price: 9000, blurb: 'Frosted cyan glow.', style: 'banner-ice' }
];

const shopItem = id => SHOP_ITEMS.find(i => i.id === id);
const ownsItem = item => item.price === 0 || purchases.some(p => p.itemId === item.id);
const defaultItem = kind => SHOP_ITEMS.find(i => i.kind === kind && i.price === 0);

/** What's worn for a kind: the equipped item if it's owned, otherwise the free one. */
function equippedItem(kind) {
  const item = shopItem((settings.equipped || {})[kind]);
  return item && item.kind === kind && ownsItem(item) ? item : defaultItem(kind);
}

/** Put the worn theme on the page. Called at startup, after imports and after equipping. */
function applyCosmetics() {
  const root = document.documentElement;
  SHOP_ITEMS.filter(i => i.kind === 'theme').forEach(i => root.classList.remove(`theme-${i.id.replace('theme_', '')}`));
  const theme = equippedItem('theme');
  if (theme.price > 0) root.classList.add(`theme-${theme.id.replace('theme_', '')}`);
}

function openShop() {
  renderShop();
  document.getElementById('shop').classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function closeShop() {
  document.getElementById('shop').classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

function shopPreview(item) {
  if (item.kind === 'theme') {
    return `<span class="w-10 h-10 shrink-0 rounded-lg border border-neon-border/60" style="background:linear-gradient(180deg, ${item.swatch.join(', ')})" aria-hidden="true"></span>`;
  }
  if (item.kind === 'bannerStyle') {
    return `<span class="w-10 h-10 shrink-0 rounded-lg border border-neon-border/60 bg-black flex items-center justify-center font-marquee text-lg text-neon-pink neon-glow-pink ${item.style}" aria-hidden="true">M</span>`;
  }
  return `<button type="button" onclick="previewSound('${item.id}')" aria-label="Preview" class="w-10 h-10 shrink-0 rounded-lg border border-neon-border/60 bg-black text-neon-cyan flex items-center justify-center active:scale-90 transition">
    <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 001.5.9l10.2-6.5a1 1 0 000-1.7L9.5 4.6A1 1 0 008 5.5z"/></svg></button>`;
}

function shopAction(item, balance) {
  const pill = 'text-xs font-bold px-3 py-2 rounded-lg';
  if (equippedItem(item.kind).id === item.id) return `<span class="${pill} whitespace-nowrap text-neon-green bg-neon-green/15">Equipped</span>`;
  if (ownsItem(item)) return `<button type="button" onclick="equipItem('${item.id}')" class="${pill} whitespace-nowrap bg-neon-elevated text-white border border-neon-border active:scale-95 transition">Equip</button>`;
  if (balance < item.price) return `<span class="${pill} block px-0 text-neon-gray text-right leading-tight">Need ${formatCash(item.price - balance)} more</span>`;
  return `<button type="button" onclick="promptBuy('${item.id}')" class="${pill} whitespace-nowrap bg-neon-hot text-white active:scale-95 transition">Buy ${formatCash(item.price)}</button>`;
}

function renderShop() {
  const balance = bankBalance(career, purchases);
  document.getElementById('shop').innerHTML = `
    <div class="max-w-lg mx-auto px-safe pt-safe pb-safe space-y-4">
      <div class="flex items-center justify-between gap-3 pt-2">
        <div>
          <p class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">The shop</p>
          <p class="whitespace-nowrap font-display text-2xl text-neon-green neon-glow-cyan tabular-nums">${formatCash(balance)}</p>
        </div>
        <button onclick="closeShop()" class="text-xs font-semibold text-neon-gray border border-neon-border/70 rounded-full px-3 py-2">Close</button>
      </div>
      <p class="text-xs text-neon-gray">Cosmetic only. Spending never touches your workouts, rank or records.</p>
      ${SHOP_KINDS.map(k => `
        <div class="bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-3">
          <div>
            <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">${k.title}</h2>
            <p class="text-[11px] text-neon-gray">${k.blurb}</p>
          </div>
          ${SHOP_ITEMS.filter(i => i.kind === k.kind).map(item => `
            <div data-shop-item="${item.id}" class="flex items-center gap-3 min-w-0">
              ${shopPreview(item)}
              <div class="flex-1 min-w-0">
                <p class="text-sm font-bold text-white leading-tight">${escapeHtml(item.name)}</p>
                <p class="text-[11px] text-neon-gray leading-snug">${escapeHtml(item.blurb)}</p>
              </div>
              <div class="shrink-0 max-w-[6.5rem]">${shopAction(item, balance)}</div>
            </div>`).join('')}
        </div>`).join('')}
      <div class="h-4"></div>
    </div>`;
}

function previewSound(id) {
  Sound.unlock();
  Sound.play(shopItem(id).sound);
}

function promptBuy(id) {
  const item = shopItem(id);
  openModal({
    title: `Buy ${item.name}?`,
    message: `${formatCash(item.price)} comes out of your bank. It's cosmetic, and you can switch back any time.`,
    confirmLabel: 'Buy',
    danger: false,
    onConfirm: async () => {
      if (ownsItem(item) || bankBalance(career, purchases) < item.price) return renderShop();
      await Store.put('purchases', { id: newId(), itemId: item.id, price: item.price, at: Date.now() });
      purchases = await Store.getAll('purchases');
      Sound.play('record');
      await equipItem(item.id);
      renderHud();
      showToast(`${item.name} is yours.`);
    }
  });
}

async function equipItem(id) {
  const item = shopItem(id);
  if (!ownsItem(item)) return;
  await updateSetting('equipped', { ...(settings.equipped || {}), [item.kind]: item.id });
  applyCosmetics();
  renderShop();
}
