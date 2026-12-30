import { store } from '../lib/store.js';
import { supaClient } from '../api/supa-client.js';
import { analyzeCloser, type CloserHistoryItem } from '../lib/closerEngine.js';

const closerHistory: CloserHistoryItem[] = [];

const rotatingPhrases = [
  "Escribe la objeción de tu cliente",
  "Ej: No tengo presupuesto este mes",
  "Ej: Necesito pensarlo con mi socio",
  "Ej: Es muy caro para lo que ofrece",
  "Ej: Ya trabajo con otro proveedor",
  "Escribe / para ver ejemplos",
];
let phraseIdx = 0;
let phraseInterval: number | null = null;

function startPhraseRotation(input: HTMLTextAreaElement | HTMLInputElement | null) {
  if (!input || phraseInterval) { return; }
  if (input.value.trim().length > 0) { return; }
  input.placeholder = rotatingPhrases[0]!;
  phraseIdx = 0;
  updateCursor();
  phraseInterval = window.setInterval(() => {
    if (!input || document.activeElement === input && input.value.trim().length > 0) { return; }
    if (input.value.trim().length > 0) {
      if (phraseInterval) { clearInterval(phraseInterval); phraseInterval = null; }
      return;
    }
    phraseIdx = (phraseIdx + 1) % rotatingPhrases.length;
    input.style.transition = "opacity 220ms ease";
    input.style.opacity = "0.35";
    setTimeout(() => {
      if (!input) { return; }
      input.placeholder = rotatingPhrases[phraseIdx]!;
      input.style.opacity = "1";
      updateCursor();
    }, 220);
  }, 2600);
}

function stopPhraseRotation() {
  if (phraseInterval) {
    clearInterval(phraseInterval);
    phraseInterval = null;
  }
}

function updateCursor() {
  const input = document.getElementById('client-input') as HTMLTextAreaElement | null;
  const cursor = document.getElementById('closer-cursor') as HTMLElement | null;
  if (!input || !cursor) { return; }
  const isEmpty = input.value.trim().length === 0;
  const isFocused = document.activeElement === input;
  if (isEmpty && (isFocused || !input.value)) {
    cursor.classList.remove('hidden');
    cursor.style.left = '22px';
  } else {
    cursor.classList.add('hidden');
  }
}

function scrollThreadToBottom(thread: HTMLElement) {
  thread.scrollTo({ top: thread.scrollHeight, behavior: 'smooth' });
}

/* Revelado en cascada de la respuesta (estilo Gemini): cada sección aparece
   con un pequeño retraso incremental para dar sensación de generación fluida */
function staggerReveal(root: Element) {
  const selectors = [
    '.closer-conv-p',
    '.closer-version',
    '.closer-divider',
    '.closer-playbook-title',
    '.closer-strategy',
    '.closer-script-killer',
    '.closer-calibrated-item',
    '.closer-conv-closing',
  ];
  const els = Array.from(root.querySelectorAll(selectors.join(','))) as HTMLElement[];
  els.forEach((el, i) => {
    el.classList.add('closer-reveal');
    el.style.animationDelay = `${Math.min(i * 80, 800)}ms`;
  });
}

function showEmptyState(hidden: boolean) {
  const empty = document.getElementById('closer-empty');
  if (!empty) { return; }
  if (hidden) {
    if (empty.classList.contains('hidden')) { return; }
    empty.classList.remove('hidden');
    empty.classList.add('closer-empty-leaving');
    window.setTimeout(() => {
      empty.classList.add('hidden');
      empty.classList.remove('closer-empty-leaving');
    }, 280);
  } else {
    empty.classList.remove('closer-empty-leaving');
    empty.classList.remove('hidden');
  }
}

function buildUserBubble(text: string): string {
  const safe = escapeHtml(text);
  return `
    <div class="closer-msg closer-user-msg stream-in-top">
      <div class="closer-avatar bg-gradient-to-br from-violet-500 to-violet-700">TÚ</div>
      <div class="closer-user-bubble">
        <p class="text-[15px] leading-relaxed">${safe}</p>
      </div>
    </div>`;
}

function buildAssistantBubble(): string {
  return `
    <div class="closer-msg closer-assistant-msg stream-in-top">
      <div class="closer-assistant-bubble">
        <div class="closer-thinking"><span></span><span></span><span></span></div>
      </div>
    </div>`;
}

function appendToThread(html: string): HTMLElement | null {
  const thread = document.getElementById('closer-chat');
  if (!thread) { return null; }
  showEmptyState(true);
  thread.insertAdjacentHTML('beforeend', html);
  const nodes = thread.querySelectorAll(':scope > *');
  const last = nodes[nodes.length - 1] as HTMLElement | undefined;
  scrollThreadToBottom(thread);
  return last ?? null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function init() {
  const btn = document.getElementById('analyze-button') as HTMLButtonElement | null;
  const input = document.getElementById('client-input') as HTMLTextAreaElement | null;
  if (!btn) { return; }

  const autoResize = () => {
    if (!input) { return; }
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
  };

  stopPhraseRotation();
  if (input) {
    if (input.value.includes("No estoy seguro")) { input.value = ""; }
    startPhraseRotation(input);
    updateCursor();
    autoResize();
    input.addEventListener('input', () => {
      updateCursor();
      autoResize();
      if (input.value.trim().length > 0) { stopPhraseRotation(); }
      else if (!phraseInterval) { startPhraseRotation(input); }
    });
    input.addEventListener('focus', () => {
      updateCursor();
      if (input.value.trim().length === 0 && !phraseInterval) { startPhraseRotation(input); }
    });
    input.addEventListener('blur', () => {
      updateCursor();
      if (input.value.trim().length === 0 && !phraseInterval) { startPhraseRotation(input); }
    });
    input.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        btn.click();
      }
    });
  }

  const sendIcon = btn.innerHTML;
  let isLoading = false;
  let stopped = false;
  let abortController: AbortController | null = null;
  let currentThinking: HTMLElement | null = null;

  // El botón alterna entre enviar (flecha) y detener (cuadrado), como Gemini
  const setButtonState = (loading: boolean) => {
    isLoading = loading;
    btn.classList.toggle('is-loading', loading);
    btn.setAttribute('aria-label', loading ? 'Detener' : 'Enviar');
    btn.innerHTML = loading
      ? '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"></rect></svg>'
      : sendIcon;
  };

  // Detiene la generación en curso (sirve tanto con fetch real como en modo lab)
  const stopGeneration = () => {
    stopped = true;
    if (abortController) { abortController.abort(); }
    setButtonState(false);
    currentThinking?.remove();
    currentThinking = null;
  };

  btn.onclick = async () => {
    // Si está generando, el botón detiene la petición (estilo Gemini)
    if (isLoading) { stopGeneration(); return; }

    const text = input?.value?.trim();
    if (!text) { alert('Escribe una objeción o situación de venta.'); return; }

    // 1) Burbuja del usuario (fluye desde arriba)
    appendToThread(buildUserBubble(text));
    if (input) { input.value = ''; input.style.height = 'auto'; updateCursor(); }

    // Al enviar pasamos a "modo conversación" (estilo Gemini): el título se
    // desvanece y el composer baja al fondo con una animación
    const viewEl = document.getElementById('view-closer');
    const composer = viewEl?.querySelector('.closer-composer') as HTMLElement | null;
    const composerFrom = composer?.getBoundingClientRect();
    viewEl?.classList.add('closer-sent');
    if (composer && composerFrom) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const to = composer.getBoundingClientRect();
        const dx = composerFrom.left - to.left;
        const dy = composerFrom.top - to.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          composer.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }],
            { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' },
          );
        }
      }));
    }

    // 2) Indicador de análisis (3 puntos, estilo Gemini)
    stopped = false;
    const thinkingEl = appendToThread(buildAssistantBubble());
    currentThinking = thinkingEl;

    const renderResponse = (html: string, tail = '') => `
      <div class="closer-assistant-bubble">
        ${html}
        ${tail}
      </div>`;

    // Latencia del motor IA (ms): se mide desde el envío hasta la respuesta y se
    // muestra bajo la respuesta (importante para tuning/demos)
    const latencyTag = (ms: number) => `
      <div class="closer-latency text-[10px] text-gray-400 mt-2 font-mono tracking-wide">⏱ respondido en ${Math.max(0, Math.round(ms))} ms</div>`;

    const finish = (html: string, t0: number) => {
      const elapsed = performance.now() - t0;
      const tail = latencyTag(elapsed);
      // El indicador "analizando..." se transforma en la respuesta real (estilo Gemini)
      if (thinkingEl) {
        thinkingEl.innerHTML = renderResponse(html, tail);
        thinkingEl.classList.add('closer-replaced');
        const analysis = thinkingEl.querySelector('.closer-analysis');
        if (analysis) { staggerReveal(analysis); }
        const thread = document.getElementById('closer-chat');
        if (thread) {
          scrollThreadToBottom(thread);
          // tras la cascada, asegura que el último bloque sea visible
          window.setTimeout(() => scrollThreadToBottom(thread), 1100);
        }
      } else {
        appendToThread(`<div class="closer-msg closer-assistant-msg stream-in-top">${renderResponse(html, tail)}</div>`);
      }
    };

    setButtonState(true);

    const t0 = performance.now();
    try {
      const controller = new AbortController();
      abortController = controller;
      const timeoutId = setTimeout(() => controller.abort(), 120000);

      const data = await analyzeCloser(text, closerHistory, controller.signal);
      clearTimeout(timeoutId);

      if (stopped) { return; }
      currentThinking = null;
      finish(renderPlaybook(data), t0);
      setButtonState(false);

      closerHistory.push({ role: 'user', content: text });
      closerHistory.push({
        role: 'assistant',
        content: `${data.diagnostico} Respuesta sugerida: ${data.respuesta_media} Frase killer: ${data.playbook.paso4.frase_killer}`,
      });
      if (closerHistory.length > 12) { closerHistory.splice(0, closerHistory.length - 12); }

      if (store.currentUser && store.currentUser.id !== 'lab-user-001' && supaClient?.saveCloserUsage) {
        supaClient.saveCloserUsage({
          user_id: store.currentUser.id,
          framework: 'CloserElite',
          technique: 'Analysis',
          score: data.probabilidad_cierre,
        }).catch(() => {});
      }
    } catch (err: any) {
      if (stopped || err?.name === 'AbortError') { return; }
      setButtonState(false);
      alert('Error al analizar. Intenta de nuevo.');
      thinkingEl?.remove();
      currentThinking = null;
    }
  };
}

function renderPlaybook(data: any): string {
  const corta = data.respuesta_corta || '';
  const media = data.respuesta_media || '';
  const diagnostico = data.diagnostico || '';
  const guionPrincipal = data.guion_principal || '';
  const tono = data.tono || '';
  const etiquetas: string[] = Array.isArray(data.etiquetas) ? data.etiquetas : [];
  const preguntas: string[] = Array.isArray(data.preguntas_calibradas) ? data.preguntas_calibradas : [];
  const continuidad: any[] = Array.isArray(data.continuidad) ? data.continuidad : [];
  const tecnicas: any[] = Array.isArray(data.tecnicas) ? data.tecnicas : [];
  const proximas: any[] = Array.isArray(data.proximas_objeciones) ? data.proximas_objeciones : [];
  const momentos: string[] = Array.isArray(data.momentos_cierre) ? data.momentos_cierre : [];
  const pb = data.playbook || {};
  const killer = pb?.paso4?.frase_killer || '';
  const meta = [
    data.tipo_objecion ? `Tipo: ${data.tipo_objecion}` : '',
    data.raiz ? `Raíz: ${data.raiz}` : '',
    data.sentimiento_cliente ? `Emoción: ${data.sentimiento_cliente}` : '',
    data.probabilidad_cierre ? `Cierre estimado: ${data.probabilidad_cierre}%` : '',
  ].filter(Boolean);

  let estrategias: any[] = Array.isArray(data.estrategias) ? data.estrategias : [];
  if (!estrategias.length) {
    estrategias = [
      pb?.paso1 ? { titulo: 'Etiquetar y redirigir (Voss)', explicacion: 'Desactiva la emoción antes de argumentar.', guion: `${pb.paso1.empatia || ''} ${pb.paso1.redireccion || ''}`.trim() } : null,
      pb?.paso2 ? { titulo: pb.paso2.tecnica1 || 'Técnica de influencia', explicacion: pb.paso2.tecnica2 || 'Sube la certeza en el Diez que falta.', guion: '' } : null,
      pb?.paso3 ? { titulo: 'Siguiente jugada', explicacion: pb.paso3.proxima_jugada || '', guion: '' } : null,
    ].filter(Boolean);
  }

  return `
    <div class="closer-analysis closer-conversation">

      ${meta.length ? `<div class="closer-meta text-[10px] uppercase tracking-widest text-gray-500 font-mono mb-3">${meta.map((m: string) => md(m)).join(' · ')}</div>` : ''}

      <p class="closer-conv-p">${md(diagnostico)}</p>

      ${guionPrincipal ? `
      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">DILO ASÍ</span>
        <span class="closer-playbook-name">GUION PRINCIPAL</span>
      </div>
      <blockquote class="closer-script closer-script-killer"><span class="closer-script-label">Tú dices ahora</span><p>"${md(guionPrincipal)}"</p></blockquote>
      ${tono ? `<p class="closer-strategy-text closer-calibrated-hint">Tono: ${md(tono)}</p>` : ''}` : ''}

      ${etiquetas.length ? `
      <div class="closer-divider"></div>
      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">ETIQUETAS</span>
        <span class="closer-playbook-name">VOSS</span>
      </div>
      <p class="closer-strategy-text closer-calibrated-hint">Nombra la emoción con sus palabras antes de argumentar. Elige una y dila tal cual, con voz calmada.</p>
      <ul class="closer-calibrated">
        ${etiquetas.map((e, i) => `<li class="closer-calibrated-item"><span class="closer-calibrated-num">L${i + 1}</span><span>"${md(e)}"</span></li>`).join('')}
      </ul>` : ''}

      <div class="closer-version closer-version-short">
        <span class="closer-version-tag">Respuesta rápida · 2 líneas</span>
        <p class="closer-version-text">${md(corta)}</p>
      </div>

      <div class="closer-version closer-version-full">
        <span class="closer-version-tag">Respuesta profesional · 4 líneas</span>
        <p class="closer-version-text">${md(media)}</p>
      </div>

      ${estrategias.length ? `
      <div class="closer-divider"></div>

      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">ESTRATEGIAS</span>
        <span class="closer-playbook-name">PROFESIONALES</span>
      </div>

      <ol class="closer-strategies">
        ${estrategias.map((e: any) => `
        <li class="closer-strategy">
          <h4 class="closer-strategy-title">${md(String(e.titulo || 'Estrategia'))}</h4>
          ${e.explicacion ? `<p class="closer-strategy-text">${md(String(e.explicacion))}</p>` : ''}
          ${e.guion ? `<blockquote class="closer-script"><span class="closer-script-label">Tú</span><p>"${md(String(e.guion))}"</p></blockquote>` : ''}
          ${e.si_no ? `<blockquote class="closer-script"><span class="closer-script-label">Si dicen que NO</span><p>${md(String(e.si_no))}</p></blockquote>` : ''}
          ${e.si_si ? `<blockquote class="closer-script"><span class="closer-script-label">Si dicen que SÍ</span><p>${md(String(e.si_si))}</p></blockquote>` : ''}
        </li>`).join('')}
      </ol>` : ''}

      ${continuidad.length ? `
      <div class="closer-divider"></div>
      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">CONTINUIDAD</span>
        <span class="closer-playbook-name">SI EL CLIENTE DICE → TÚ RESPONDES</span>
      </div>
      <ol class="closer-strategies">
        ${continuidad.map((c: any) => `
        <li class="closer-strategy">
          <h4 class="closer-strategy-title">Si dice: "${md(String(c.si_cliente_dice || ''))}"</h4>
          <blockquote class="closer-script"><span class="closer-script-label">Tú</span><p>"${md(String(c.que_responder || ''))}"</p></blockquote>
        </li>`).join('')}
      </ol>` : ''}

      ${tecnicas.length ? `
      <div class="closer-divider"></div>
      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">TÉCNICAS</span>
        <span class="closer-playbook-name">APLICADAS</span>
      </div>
      <ol class="closer-strategies">
        ${tecnicas.map((t: any) => `
        <li class="closer-strategy">
          <h4 class="closer-strategy-title">${md(String(t.nombre || 'Técnica'))}${t.maestro ? ` <span class="text-[10px] text-gray-500 font-mono uppercase tracking-widest">· ${md(String(t.maestro))}</span>` : ''}</h4>
          ${t.uso ? `<p class="closer-strategy-text">${md(String(t.uso))}</p>` : ''}
        </li>`).join('')}
      </ol>` : ''}

      ${killer ? `
      <div class="closer-divider"></div>

      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">FRASE</span>
        <span class="closer-playbook-name">KILLER</span>
      </div>
      <blockquote class="closer-script closer-script-killer"><span class="closer-script-label">Tú</span><p>"${md(killer)}"</p></blockquote>` : ''}

      ${preguntas.length ? `
      <div class="closer-divider"></div>

      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">PREGUNTAS</span>
        <span class="closer-playbook-name">CALIBRADAS</span>
      </div>
      <p class="closer-strategy-text closer-calibrated-hint">Úsalas de a UNA; deja que el cliente las resuelva y haz una micro-pausa después de preguntar.</p>
      <ul class="closer-calibrated">
        ${preguntas.map((q, i) => `<li class="closer-calibrated-item"><span class="closer-calibrated-num">Q${i + 1}</span><span>${md(q)}</span></li>`).join('')}
      </ul>` : ''}

      ${proximas.length ? `
      <div class="closer-divider"></div>
      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">PRÓXIMAS</span>
        <span class="closer-playbook-name">OBJECIONES PROBABLES</span>
      </div>
      <ol class="closer-strategies">
        ${proximas.map((o: any) => `
        <li class="closer-strategy">
          <h4 class="closer-strategy-title">Si aparece: "${md(String(o.objecion || ''))}"</h4>
          <blockquote class="closer-script"><span class="closer-script-label">Tú</span><p>"${md(String(o.respuesta || ''))}"</p></blockquote>
        </li>`).join('')}
      </ol>` : ''}

      ${momentos.length ? `
      <div class="closer-divider"></div>
      <div class="closer-playbook-title">
        <span class="closer-playbook-mark">OCASIONES</span>
        <span class="closer-playbook-name">DE CIERRE</span>
      </div>
      <ul class="closer-calibrated">
        ${momentos.map((m, i) => `<li class="closer-calibrated-item"><span class="closer-calibrated-num">${i + 1}</span><span>${md(m)}</span></li>`).join('')}
      </ul>` : ''}

      <div class="closer-divider"></div>

      <div class="closer-conv-p closer-conv-closing">
        <p>${md(data.siguiente_paso || '¿Cuál es el siguiente paso más pequeño que podemos cerrar hoy?')}</p>
      </div>
    </div>`;
}

/* Mini-renderizador de Markdown (negritas, itálicas, saltos de línea) */
function md(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}
