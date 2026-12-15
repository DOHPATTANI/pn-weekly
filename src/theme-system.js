// Shared Theme State Controller (Single Source of Truth used by every screen)
const UI_THEME_KEY = 'pn-weekly-ui-theme-v1';
const uiThemeOptions = {
 emerald: 'มรกต–ทอง (กรมทางหลวง)',
 ocean: 'น้ำเงินกรมท่า (ราชการ)',
 slate: 'เทาหิน (เรียบสุขุม)'
};
const uiThemeSwatches = {
 emerald: { desc: 'เอกลักษณ์กรมทางหลวง เขียวมรกตตัดทอง', colors: ['#0B3032', '#0F766E', '#E5C27B', '#F0F5F2'] },
 ocean: { desc: 'โทนน้ำเงินราชการ ภูมิฐาน สบายตา', colors: ['#142C4C', '#1D4ED8', '#93C5FD', '#EFF4FA'] },
 slate: { desc: 'โทนเทาถ่านเรียบหรู ลดความล้าสายตา', colors: ['#272F3B', '#334155', '#CBD5E1', '#F1F4F7'] }
};
const UI_SYSTEM_MEDIA = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function resolveUiMode(mode = document.documentElement.dataset.uiMode) {
 if (mode === 'dark' || mode === 'light') return mode;
 if (mode === 'system') return UI_SYSTEM_MEDIA?.matches ? 'dark' : 'light';
 return 'dark';
}

function readUiTheme() {
 try {
  const value = JSON.parse(localStorage.getItem(UI_THEME_KEY) || '{}');
  return {
   theme: uiThemeOptions[value.theme] ? value.theme : 'emerald',
   mode: ['light', 'dark', 'system'].includes(value.mode) ? value.mode : 'dark',
   fontSize: [14, 16, 18].includes(+value.fontSize) ? +value.fontSize : 16,
   motion: value.motion !== false
  };
 } catch {
  return { theme: 'emerald', mode: 'dark', fontSize: 16, motion: true };
 }
}

const UI_MODE_SVG = Object.freeze({ sun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>', moon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>' });
const uiModeIconSVG = dark => dark ? UI_MODE_SVG.sun : UI_MODE_SVG.moon;

function applyUiTheme(value = readUiTheme()) {
 const root = document.documentElement;
 const theme = uiThemeOptions[value.theme] ? value.theme : 'emerald';
 const mode = ['light', 'dark', 'system'].includes(value.mode) ? value.mode : 'dark';
 const effectiveMode = resolveUiMode(mode);
 root.dataset.uiFont = String(value.fontSize || 16);
 root.dataset.uiMotion = value.motion === false ? 'off' : 'on';
 root.dataset.uiTheme = theme;
 root.dataset.uiMode = mode;
 root.dataset.uiEffectiveMode = effectiveMode;
 root.style.colorScheme = mode === 'dark' ? 'dark' : mode === 'system' ? 'light dark' : 'light';
 const modeBtn = document.getElementById('executiveTheme'), modeIcon = document.getElementById('mode-icon');
 if (modeBtn) {
  const dark = effectiveMode === 'dark';
  modeBtn.setAttribute('aria-pressed', String(dark));
  modeBtn.title = dark ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด';
  if (modeIcon) modeIcon.innerHTML = uiModeIconSVG(dark);
 }
}

function saveUiTheme(value) {
 value = { ...readUiTheme(), ...value };
 try {
  localStorage.setItem(UI_THEME_KEY, JSON.stringify(value));
 } catch {}
 applyUiTheme(value);
}

if (UI_SYSTEM_MEDIA && !window.__pnSystemThemeBound) {
 window.__pnSystemThemeBound = true;
 const onSystemChange = () => {
  if (readUiTheme().mode === 'system') applyUiTheme();
 };
 if (typeof UI_SYSTEM_MEDIA.addEventListener === 'function') UI_SYSTEM_MEDIA.addEventListener('change', onSystemChange);
 else if (typeof UI_SYSTEM_MEDIA.addListener === 'function') UI_SYSTEM_MEDIA.addListener(onSystemChange);
}
