// ── OpenAI White Theme (para /lab y toggle global) ──
export function setOpenAITheme(on: boolean) {
  document.documentElement.classList.toggle('theme-openai', on);
  localStorage.setItem('gravity_openai_theme', on ? '1' : '0');
  // FIX: el dashboard interno sigue SIEMPRE al tema global (storage + evento para resync reactivo)
  localStorage.setItem('dashboard-theme', on ? 'light' : 'dark');
  window.dispatchEvent(new CustomEvent('gravity-theme-change', { detail: { on } }));
  const btn = document.getElementById('lab-theme-toggle');
  if (btn) { btn.textContent = on ? '◑ Gravity Dark' : '◐ OpenAI White'; }
}

export function initOpenAITheme() {
  const saved = localStorage.getItem('gravity_openai_theme');
  // white por defecto en toda la app si no hay tema guardado
  const shouldOn = saved ? saved === '1' : true;
  setOpenAITheme(shouldOn);
  document.getElementById('lab-theme-toggle')?.addEventListener('click', () => {
    const isOn = document.documentElement.classList.contains('theme-openai');
    setOpenAITheme(!isOn);
  });
  // toggle global con ?theme=openai o ?theme=dark
  const params = new URLSearchParams(window.location.search);
  if (params.get('theme') === 'openai') { setOpenAITheme(true); }
  if (params.get('theme') === 'dark') { setOpenAITheme(false); }
}
