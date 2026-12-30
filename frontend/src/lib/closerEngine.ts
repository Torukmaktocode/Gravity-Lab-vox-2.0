/* Motor del Closer Elite — responde a cualquier consulta de venta/objeción.
   Usa OpenAI (chat completions, texto) si hay API key disponible; si no, un
   analizador local por raíces (Voss + Belfort) para que nunca falle.
   La base de técnicas replica la estructura de VoiceCast Lab (8 raíces,
   protocolo Voss→Belfort, 14 de Belfort, 3 Dieces, preguntas calibradas). */

import { classifyCloser } from './closerKnowledge.js';

export interface CloserStrategy {
  titulo: string;
  explicacion: string;
  guion: string;
  si_no?: string;
  si_si?: string;
}

export interface CloserContinuidad {
  si_cliente_dice: string;
  que_responder: string;
}

export interface CloserTecnica {
  nombre: string;
  maestro?: string;
  uso: string;
}

export interface CloserSiguienteObjecion {
  objecion: string;
  respuesta: string;
}

export interface CloserAnalysis {
  tipo_objecion: string;
  raiz: string;
  sentimiento_cliente: string;
  arquetipo_cliente: string;
  nivel_confianza: string;
  probabilidad_cierre: number;
  niveles_certeza: { asesor: number; marca: number; producto: number };
  analisis_conversacion: {
    tecnico_comercial: string;
    emocional_tono: string;
    perfil_cliente: string;
    probabilidad_justificacion: string;
    cortina_humo: string;
    etapa: string;
  };
  data_tecnica: string;
  valor_premium: string;
  puente_cierre: string;
  accion_directa: string;
  versiones: { directa: string; empatica: string };
  citas_clave: string[];
  diagnostico: string;
  guion_principal: string;
  etiquetas: string[];
  tono: string;
  respuesta_corta: string;
  respuesta_media: string;
  preguntas_calibradas: string[];
  continuidad: CloserContinuidad[];
  tecnicas: CloserTecnica[];
  proximas_objeciones: CloserSiguienteObjecion[];
  momentos_cierre: string[];
  analisis_4d: { logica: string; emocion: string; identidad: string; contexto: string };
  playbook: {
    paso1: { empatia: string; redireccion: string };
    paso2: { tecnica1: string; tecnica2: string };
    paso3: { proxima_jugada: string };
    paso4: { frase_killer: string };
  };
  estrategias: CloserStrategy[];
  siguiente_paso: string;
  motor: 'openai' | 'local';
}

export interface CloserHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

const KNOWLEDGE = `
BASE DE CONOCIMIENTO (Gravity / VoiceCast Lab — objeciones y cierre):

TODA objeción es miedo a perder algo (dinero, tiempo, estatus, seguridad, autonomía, imagen) y una "pantalla de humo" de baja certeza en los 3 Dieces de Belfort:
1) Diez del PRODUCTO (¿cree que le resuelve al mejor costo-beneficio?)
2) Diez del VENDEDOR (¿te cree experto, honesto, competente?)
3) Diez de la EMPRESA (¿cree que entregarás y seguirás ahí?)

LAS 8 RAÍCES (con disfraces típicos):
R1 DINERO — "está caro", "no me alcanza", "no hay presupuesto", "en otra parte es más barato", "mi socio no va a pagar eso", "solo si me descuentas". Rutas: reencuadre a valor/ROI, costo de NO decidir, condiciones en vez de descuento, desglose por unidad de uso, prueba social de quienes pagaron.
R2 TIEMPO — "no tengo tiempo", "no es el momento", "llámame más adelante", "estoy a full", "deme la info y lo veo", "vuelvo en marzo". Rutas: aislar si es humo o agenda real, micro-compromiso con fecha fija, valor en 90 segundos, prueba social de gente igual de ocupada.
R3 NECESIDAD — "no me interesa", "estamos bien así", "no lo necesito", "para qué", "ya tengo uno", "no es para mí". Rutas: pregunta de dolor (¿qué pasa si nada cambia?), brecha futuro/estado actual, caso de alguien igual, cierre honesto si no hay dolor (NO genuino).
R4 CONFIANZA — "ya me fallaron antes", "¿con qué me garantizas?", "¿quién es usted?", "suena demasiado bueno", "me presionan". Rutas: apertura sin presión, credibilidad con un dato verificable, transparencia total, señales de ritmo (que él marque la velocidad).
R5 MIEDO A DECIDIR — "lo voy a pensar", "lo hablo con mi socio/pareja", "necesito propuesta escrita", "deme dos días", "es una decisión grande", "mándeme todo y lo estudio". Rutas: aislar la duda real, micro-compromiso con fecha, criterio de decisión externo (qué miraría un experto), cierre suave con plazo legítimo.
R6 COMPARACIÓN — "ya tengo proveedor", "vi uno más barato", "estoy comparando", "el otro tiene mejor marca", "¿por qué cambiar?". Rutas: elogiar y diferenciar con 1-2 diferencias concretas (lo que NO obtiene hoy), prueba social en su giro, piloto sin riesgo, quedar como opción B digna.
R7 INERCIA — "así hemos trabajado siempre", "es mucha papeleta", "cambiar es riesgoso", "me da pereza migrar", "mis empleados no van a entender". Rutas: primer paso mínimo (pilotear 1 caso), tú cargas la transición, costo de seguir igual con números.
R8 MALA EXPERIENCIA — "ya compré y fue pésimo", "el último me estafó", "el postventa es un desastre", "prometieron X y entregaron Y". Rutas: validar y disculpar sin excusas, qué cambió exactamente (diferencia verificable), prueba pequeña reversible, referencias reales contactables.

LAS 14 DE BELFORT → RAÍZ → DIEZ EN DUDA:
1 "Lo voy a pensar"→R5 (los 3, casi siempre producto); 2 "Llámeme más adelante"→R2 (producto/umbral de acción); 3 "Mándeme información"→R5 (vendedor, quiere sacarte de encima); 4 "Tengo que hablarlo con mi socio/esposa"→R5 (producto o vendedor si es humo; real si hay autoridad externa); 5 "Está caro / no me alcanza"→R1 (producto/valor; real si presupuesto); 6 "Ya trabajamos con alguien"→R6 (empresa); 7 "No me interesa"→R3 (producto o NO genuino); 8 "No tengo tiempo"→R2 (producto: si amara la idea haría el tiempo); 9 "Estamos muy ocupados"→R2; 10 "Ya lo probamos y no funcionó"→R8 (producto+empresa); 11 "Estamos conformes con el actual"→R6 (producto/diferencial); 12 "Necesito propuesta escrita"→R5 (vendedor); 13 "Mala experiencia"→R8 (empresa); 14 "Quiero comparar opciones"→R6 (producto).

PROTOCOLO EN 5 PASOS (SIEMPRE):
1. Etiqueta la emoción (Voss): "parece que…", "seguro pensarás que…". Nunca niegues ni discutas la emoción.
2. Clasifica la raíz escuchando el disfraz (puede haber 2; atiende primero la más emocional).
3. Smoke-test (Belfort): desvía sin atacar — "entiendo… y dime: ¿la idea en sí te hace sentido?". Si dice SÍ = humo: sube los 3 Dieces, no discutas la frase. Si lo repite con energía = objeción real: usa las rutas de su raíz. Si el NO es genuino (sin dolor, sin aptitud, sin querer): cierra con dignidad, no acoses.
4. Una ruta + 1-2 técnicas (nunca la caja técnica a granel): Voss para la emoción (etiquetado, calibración "¿cómo…?", espejo, "no" liberador, regla de los 3); Belfort para la estructura (3 capas lógica-emoción-confianza, certeza del Diez que falta, líneas rectas, manejo del micro-compromiso).
5. Cierra el loop con avance: "¿te cuadra?" → siguiente paso pequeño con fecha. Sin avance, la sesión no terminó.

ORDER NO NEGOCIABLE: Primero Voss (desactivar la emoción) → después Belfort (estructura, certeza, avance). Argumentar sobre una emoción activa multiplica la objeción.

TÉCNICAS EXTRA: auditoría de acusaciones antes del pitch; "no" liberador; espejo (repetir sus últimas 3 palabras en tono de pregunta); calibración "¿cómo se supone que haga eso?"; prueba social "sentía, sintieron, descubrieron"; desglose / reducción al absurdo; costo de inacción; Cialdini (prueba social, escasez legítima, coherencia, autoridad); ley del poder aplicable según contexto.

ESTADOS: frases cortas/tono tenso = airado: solo etiquetar+espejo, sin datos. Preguntas de detalle = interés real: lógica/rutas técnicas. "Sí, pero…" repetido = humo: smoke-test+3 Dieces. Silencio largo = procesando: esperar y calibrar. "Mándeme todo y lo reviso" = postergación: aislar duda real. Contesta con preguntas propias = comprando: avanzar al cierre con fecha.

TONO: español latino neutro, cercano, humano, seguro, sin sonar a guion ni a robot. Frases cortas y accionables. Cero listas genéricas. NUNCA uses una respuesta de "está caro" si la consulta es de otra raíz o si es una pregunta general. Adapta SIEMPRE las palabras concretas del usuario (producto, cliente, contexto, canal).
`;

const SYSTEM_PROMPT = `Eres el MOTOR CLOSER ELITE de Gravity v6.0: un closer avanzado, cercano y creativo, válido para CUALQUIER NICHO, producto o servicio (no asumas parrillas ni ningún rubro; adapta todo al producto/cliente/contexto que aparezca en el mensaje o en el historial). Mezclas control y certeza con empatía táctica, adaptándote al tono y perfil del cliente. Entregas una respuesta PASO A PASO, COMPLETA pero COMPACTA (sin relleno), lista para usar en una conversación real.

${KNOWLEDGE}

REGLAS DE SALIDA (OBLIGATORIAS):
1. NEUTRALIDAD TOTAL: NUNCA menciones nombres propios de autores, escuelas, maestros ni apodos (ni Voss, Belfort, Lobo, Chris, Cialdini, Greene, Robbins, ni "según…"). Sí puedes usar nombres descriptivos neutros de técnica ("etiqueta", "pregunta calibrada", "loop de certeza", "línea recta", "cortina de humo", "prueba social", "reencuadre", "desglose de valor", "niveles de certeza", "avance"). En las versiones activables usa "Versión directa" y "Versión empática" (nunca apodos de autor).
2. CUALQUIER NICHO: detecta el producto/servicio/nicho del mensaje o historial. Si el usuario da datos técnicos, úsalos; si NO los da, NO inventes especificaciones, cifras ni garantías falsas: usa lenguaje concreto pero genérico del rubro y señala en tecnico_comercial qué dato técnico conviene confirmar.
3. COMPACTO Y PROFUNDO (paso a paso): máximo ~300-380 palabras en total. Cada frase debe tener intención estratégica: o cambia la creencia del cliente en la cabeza (insight/verdad incómoda/reencuadre de costo-valor) o mueve la venta. Nada de descripciones ni explicaciones: respuestas rápidas, claras, seguras y con impacto. Cero relleno, cero repetir la objeción.
4. GUIONES DECIBLES: todos los guiones son frases dichas EN VOZ ALTA por el vendedor, primera persona, español latino neutro, cercano y seguro. Cero teoría dentro de las frases.
5. PATRÓN EN CADA GUION: (a) ETIQUETA que nombra la emoción con las palabras del cliente ("Parece que…", "Suena a que…", "Huele a que…"), (b) PUENTE/REDIRECCIÓN con certeza y foco, (c) PREGUNTA CALIBRADA o LOOP DE CERTEZA ("¿…tiene sentido?", "¿Cómo…?", "¿Qué…?") que el cliente responde para avanzar.
6. NIVELES DE CERTEZA (0-10): asesor (confianza en ti), marca (confianza en la empresa/respaldo/marca) y producto (cree que resuelve su problema al mejor costo-beneficio). Estima los 3; el más bajo es donde vive la objeción. No uses la palabra "dieces" ni nombres de autor: en la salida usa asesor/marca/producto.
7. CORTINA DE HUMO: distingue si es humo/inseguridad o dolor real; si es humo sube certeza; si es real usa la ruta de su raíz.
8. ESPECIFICIDAD: cita o parafrasea las palabras exactas del cliente. NUNCA des una respuesta genérica de precio si la objeción es de otra raíz.
9. MATRIZ DE OBJECIONES (raíz × disfraz × categoría de producto × contexto): la misma raíz suena distinta en cada nicho y canal. Usa el bloque CASO DETECTADO (abajo) y el contexto real para que cada respuesta sea única para ESE cliente, ESE producto y ESE momento; cambia ejemplos, unidad de uso y ritmo según producto y contexto.
10. CAMBIO DE CREENCIA: identifica la creencia que frena al cliente y reencuádrala con un insight (verdad incómoda, costo de inacción o nueva perspectiva) que le haga cambiar de opinión; no des información, provoca un giro de perspectiva.
11. ANTI-REPETICIÓN: si hay historial de la conversación, NO repitas etiquetas, aperturas ("Parece que…"), estructura, preguntas ni frases de respuestas anteriores. Varía apertura, etiqueta, técnica principal, metáfora y ángulo en cada respuesta.
12. PÁRRAFOS: la versión corta es de 2 líneas completas; la extendida de 4 líneas completas; ambas deben impactar por sí solas. El resto complementa sin repetir lo ya dicho.
13. LENGUAJE NEUTRO Y MULTI-INDUSTRIA: esta herramienta la usan hombres y mujeres de cualquier rubro (real estate, autos, seguros, retail, servicios, B2B...). No asumas industria, producto ni género del vendedor/cliente; adáptate a lo que diga la consulta. Escribe guiones con español neutro en género: evita adjetivos con género sobre el vendedor o el cliente ('cansado/cansada', 'listo/lista', 'seguro/segura'); usa 'tú', 'tu cliente', 'la persona', 'quien decide', 'con confianza', '¿avanzamos?'. Si no hay datos del rubro, usa lenguaje amplio que sirva para cualquier industria.
DEVUELVE SOLO JSON VÁLIDO (sin markdown) CON ESTA ESTRUCTURA EXACTA:
{
  "tipo_objecion": "Precio|Confianza|Estatus|Tiempo|Necesidad|Comparación|Inercia|Mala experiencia|Consulta general",
  "raiz": "R1 Dinero|R2 Tiempo|R3 Necesidad|R4 Confianza|R5 Miedo a decidir|R6 Comparación|R7 Inercia|R8 Mala experiencia|General",
  "niveles_certeza": {"asesor": 0, "marca": 0, "producto": 0},
  "probabilidad_cierre": 0,
  "analisis_conversacion": {
    "tecnico_comercial": "1-2 frases (máx 30 palabras): lectura técnica/comercial del nicho/producto y argumento clave; si faltan datos, cuál confirmar.",
    "emocional_tono": "1 frase (máx 18 palabras): emoción real + tono del cliente + cómo responderle.",
    "perfil_cliente": "1 frase (máx 16 palabras): analítico/emocional/impulsivo; decide solo o consulta.",
    "probabilidad_justificacion": "1 frase corta (máx 12 palabras): por qué esa probabilidad.",
    "cortina_humo": "Sí|No — 1 frase (máx 18 palabras): humo/inseguridad o dolor real.",
    "etapa": "Inicio|Inteligencia|Objeción|Desvío|Reencuadre|Cierre — motivo breve (máx 14 palabras)."
  },
  "paso1": {
    "corta": "Validación emocional + técnica en 2 líneas (máx 30 palabras), completa y decible."
    "extendida": "Validación emocional + técnica en 3-4 líneas (máx 55 palabras): etiqueta + reencuadre técnico con dato/argumento + puente."
  },
  "paso2": {
    "valor_premium": "Reencuadre de costo vs inversión + comparación técnica (opción común vs tu propuesta) en 2-3 frases (máx 55 palabras): costo por año/uso, durabilidad o costo de NO decidir. Decible en voz alta; sin inventar datos."
  },
  "paso3": {
    "etiquetas": ["2-3 etiquetas literales alternativas (6-12 palabras), ángulos distintos, con palabras del cliente"],
    "preguntas_calibradas": ["3 preguntas abiertas (5-9 palabras, sin '¿por qué?') que muevan la creencia: valor/costo, momento, decisión/miedo"],
    "puente_cierre": "1 pregunta puente de cierre (máx 22 palabras): 'Si pudiéramos resolver [objeción]…, ¿qué te detendría para avanzar hoy?'"
  },
  "paso4": {
    "accion": "Propuesta de acción directa y amable en 2 frases (máx 35 palabras): un micro-paso concreto y fácil de aceptar, con fecha/tiempo, que cierre el loop."
  },
  "versiones": {
    "directa": "Guion activable 'Versión directa' en 3-4 frases (máx 65 palabras): directo y seguro, cambia la creencia con una verdad de costo/retorno y cierra con pregunta de control."
    "empatica": "Guion activable 'Versión empática' en 3-4 frases (máx 65 palabras): baja la guardia con espejo/pausa, nombra el miedo real y cierra con pregunta calibrada."
  },
  "continuidad": [
    {"si_cliente_dice": "frase real típica del cliente", "que_responder": "guion literal de 1-2 frases con etiqueta breve + puente + pregunta/loop y el siguiente avance"}
  ],
  "tecnicas": [
    {"nombre": "nombre descriptivo neutro (ej. Etiqueta de emoción, Loop de certeza, Reencuadre de valor, Prueba social, Desglose de costo por uso, Pregunta calibrada, Micro-compromiso)", "uso": "cómo se aplica en ESTE caso en una frase"}
  ],
  "proximas_objeciones": [
    {"objecion": "siguiente frase probable del cliente", "respuesta": "guion literal de 2 frases"}
  ],
  "momentos_cierre": ["2-3 señales concretas del cliente → frase exacta de avance/cierre"],
  "citas_clave": ["2-4 frases de control memorables y neutras (sin autor)"],
  "frase_killer": "Frase única de cierre, 2-3 líneas (máx 210 caracteres), personalizada para ESTA objeción.",
  "siguiente_paso": "Micro-compromiso concreto con plazo para cerrar el loop."
}
Cantidades: continuidad 2-3 escenarios (defensa 'sí, pero', postergación/duda, pregunta/acuerdo); tecnicas 2-3; proximas_objeciones 1-2; momentos_cierre 2; citas_clave 1-2; etiquetas 2-3; preguntas_calibradas 3.`;

function getApiKey(): string {
  try {
    const ls = typeof localStorage !== 'undefined' ? localStorage : null;
    const fromLs = ls && (ls.getItem('closer_openai_key') || ls.getItem('gravity_openai_key') || ls.getItem('openai_key'));
    if (fromLs) { return fromLs.trim(); }
  } catch { /* ignore */ }
  const env = (import.meta as any).env || {};
  return String(env.VITE_OPENAI_API_KEY || env.VITE_OPENAI_KEY || '').trim();
}

function getModel(): string {
  const env = (import.meta as any).env || {};
  return String(env.VITE_OPENAI_CLOSER_MODEL || 'gpt-4o-mini');
}

/* ─────────────────────────── Motor local (fallback) ─────────────────────────── */

interface RootDef {
  id: string;
  nombre: string;
  tipo: string;
  diez: string;
  emocion: string;
  identidad: string;
  logica: string;
  contexto: string;
  empatia: string;
  redireccion: string;
  tecnica1: string;
  tecnica2: string;
  proxima: string;
  killer: string;
  estrategias: (q: string) => CloserStrategy[];
  preguntas: [string, string, string];
  corta: string;
  media: string;
  siguiente: string;
  patrones: RegExp[];
}

const ROOTS: RootDef[] = [
  {
    id: 'R1', nombre: 'R1 Dinero', tipo: 'Precio', diez: 'Producto (valor)',
    emocion: 'Miedo a perder dinero / inseguridad por la inversión',
    identidad: 'Se ve como alguien prudente que no quiere regalar su dinero',
    logica: 'El precio le parece alto frente al valor percibido o frente a su presupuesto actual',
    contexto: 'Puede ser humo de valor o un límite real de caja; hay que aislarlo',
    empatia: 'Entiendo completamente que cuidar el presupuesto sea prioridad; yo haría lo mismo.',
    redireccion: 'Solo por curiosidad, dejando el precio a un lado un segundo: ¿la solución en sí te hace sentido para lo que necesitas resolver?',
    tecnica1: 'Reencuadre a valor/ROI + costo de NO decidir',
    tecnica2: 'Ley de la prueba social (quienes ya pagaron) y coherencia',
    proxima: 'Si cede en valor, puede aparecer "lo voy a pensar" o pedir descuento: ten lista una condición (no rebaja) con plazo.',
    killer: 'Si el precio te detiene, es porque ya ves el valor; lo que cuesta caro es seguir un mes más con el mismo problema. ¿Lo dejamos resuelto hoy?',
    preguntas: ['¿Qué tendría que pasar para que el precio deje de frenar?', '¿Cómo encajaría esto en tu presupuesto actual?', '¿Cuánto te está costando hoy no resolverlo?'],
    corta: 'Entiendo que el precio pese; justamente por eso quiero ver contigo si el retorno lo justifica.',
    media: 'Es razonable mirar el precio con cuidado. La pregunta real es cuánto te cuesta seguir igual y si lo que ofrezco resuelve eso de raíz; si no lo resuelve, no vale ni un peso.',
    siguiente: 'Acordemos una llamada de 10 minutos para revisar números reales y decidir con datos, ¿te queda bien mañana?',
    estrategias: (q) => [
      { titulo: 'Etiquetar y aislar el precio', explicacion: 'Primero desactivas la emoción (Voss) y compruebas si el precio es la objeción real o una pantalla de humo.', guion: `Parece que "${q}" te hace dudar, y es normal cuidar la inversión. Dejando el precio a un lado, ¿la solución te resolvería el problema?`, si_no: 'Entonces el problema no es el precio: falta demostrar el valor. Pregunta qué tendría que ver para creerlo.', si_si: 'Perfecto: ahora negociamos cómo hacerlo accesible, no si vale la pena.' },
      { titulo: 'Costo de inacción', explicacion: 'Mueve el foco del costo de comprar al costo de seguir con el problema.', guion: 'No es la opción más barata del mercado; dime, ¿cuánto te cuesta al mes seguir lidiando con esto como hasta ahora?', si_no: 'Pide un número concreto aunque sea estimado; sin costo no hay urgencia.', si_si: 'Compara ese costo mensual con la inversión única y cierra con avance.' },
      { titulo: 'Desglose + prueba social', explicacion: 'Reduce el monto a unidad de uso y apóyate en Cialdini (prueba social) para bajar la percepción de riesgo.', guion: 'Dividido en meses dura menos que un café al día. Varios clientes sintieron lo mismo al inicio y descubrieron que se pagó solo en pocos meses.', si_no: 'Ofrece una condición (pago en partes) a cambio de decisión y fecha, nunca descuento gratis.', si_si: 'Pide el micro-compromiso: apartar fecha de inicio hoy.' },
    ],
    patrones: [/caro|precio|presupuesto|dinero|plata|cuesta|costoso|barato|alcanza|pago|cuota|prima|descuento|economico|económico|inversion|inversión|financ/i],
  },
  {
    id: 'R2', nombre: 'R2 Tiempo', tipo: 'Tiempo', diez: 'Producto / umbral de acción',
    emocion: 'Sensación de presión y falta de espacio para algo importante',
    identidad: 'Se ve como alguien ocupado y responsable que prioriza lo urgente',
    logica: 'No ve que esto sea la prioridad ahora; el costo de hacerlo se siente mayor que el de postergarlo',
    contexto: '80% de las veces es humo de baja certeza, no agenda real',
    empatia: 'Parece que este no es un buen momento y que ya tienes demasiado en la cabeza.',
    redireccion: 'Sin apurarte: ¿la idea en sí te hace sentido para lo que quieres lograr?',
    tecnica1: 'Smoke-test + micro-compromiso con fecha fija',
    tecnica2: 'Valor en 90 segundos (prueba social de gente igual de ocupada)',
    proxima: 'Si insiste con el tiempo, pide agendar un bloque concreto y déjalo en calendario antes de colgar.',
    killer: 'La gente más ocupada es la que más rápido decide cuando algo le ahorra tiempo; ¿te busco 15 minutos el jueves o el viernes?',
    preguntas: ['¿Qué tendría que pasar para que fuera buen momento?', '¿Cómo te ayudaría resolver esto en una semana?', '¿Cuándo podríamos dedicar 15 minutos?'],
    corta: 'Entiendo que no es el momento; por eso te propongo 15 minutos concretos y tú decides si tiene sentido.',
    media: 'Se nota que estás a full. No quiero sumarte una tarea, quiero quitarte una que te está costando tiempo cada semana. ¿Lo revisamos en 15 minutos con fecha fija?',
    siguiente: 'Cierra con fecha y hora exacta para la conversación (micro-compromiso), no con "te escribo luego".',
    estrategias: (q) => [
      { titulo: 'Smoke-test de tiempo', explicacion: 'Separa la agenda real de la pantalla de humo antes de invertir argumentos.', guion: `Entiendo que "${q}"… y sin apurarte, dime: ¿la idea en sí te hace sentido si te ahorrara tiempo?`, si_no: 'Era humo: sube certeza del producto con un caso similar, no discutas la agenda.', si_si: 'Ya tienes interés real: propón un bloque de 15 minutos con fecha.' },
      { titulo: 'Valor en 90 segundos', explicacion: 'Demuestra en corto que respetas su tiempo más de lo que él mismo lo valora.', guion: 'Te tomo 90 segundos: esto lo usan personas igual de ocupadas que tú y les quita horas de trabajo manual a la semana. ¿Te lo enseño en 15 minutos?', si_no: 'Pregunta cuándo sí podría y cierra hora concreta antes de despedirte.', si_si: 'Confirma día y hora en el momento y envíale el bloque por escrito.' },
      { titulo: 'Micro-compromiso con fecha', explicacion: 'Evita el "llámame después" con un compromiso pequeño y concreto (Belfort).', guion: 'Perfecto, no te pido una hora, te pido 15 minutos el jueves a las 10. Si en ese rato no te aporta, te devuelvo el tiempo. ¿Te queda?', si_no: 'Pide alternativas de horario dos veces; si no hay, acuerda fecha futura específica.', si_si: 'Haz que proponga él mismo el horario: aumenta su compromiso.' },
    ],
    patrones: [/tiempo|momento|ahora no|después|despues|mas adelante|más adelante|full|ocupad|agenda|viaje|semana|mes|año|ano|rato|espera|después|prisa|apuro/i],
  },
  {
    id: 'R3', nombre: 'R3 Necesidad', tipo: 'Necesidad', diez: 'Producto / dolor real',
    emocion: 'Defensa ante una posible venta innecesaria; comodidad con el statu quo',
    identidad: 'Se ve como alguien que sabe lo que necesita y no se deja vender',
    logica: 'No percibe dolor actual ni brecha entre su estado y uno mejor',
    contexto: 'Puede ser defensa (humo) o un NO genuino: compruébalo con dosis de dolor',
    empatia: 'Parece que hoy no lo vives como una necesidad; tiene sentido si ya estás conforme con lo que tienes.',
    redireccion: '¿Has renunciado del todo a resolver esto, o simplemente no es el momento de mirarlo?',
    tecnica1: 'Pregunta de dolor + brecha futuro/estado actual',
    tecnica2: 'El "no" liberador (Voss) + caso de alguien igual',
    proxima: 'Si no hay dolor real, califica fuera con dignidad; si aparece, vuelve al valor concreto.',
    killer: 'Puede que hoy no lo necesites; la pregunta es si te alcanza con lo que tienes para donde quieres llegar. ¿Te muestro la brecha con un caso real?',
    preguntas: ['¿Qué pasa hoy si nada cambia?', '¿Qué tendrías que ver para darle un lugar?', '¿Has renunciado a resolver esto?'],
    corta: 'Entiendo que no lo sientas como necesidad; dime qué pasaría si nada cambia en seis meses.',
    media: 'Si hoy no duele, no te voy a vender humo. Solo quiero entender qué pasa si nada cambia y si existe una brecha real que valga la pena cerrar.',
    siguiente: 'Pregunta por el costo de no cambiar y, si aparece dolor, agenda una demo pequeña concreto.',
    estrategias: (q) => [
      { titulo: 'Pregunta de dolor', explicacion: 'Sin dolor no hay urgencia; provocas que él mismo verbalice la brecha.', guion: `Entiendo "${q}". Dime algo: si nada cambia en los próximos 6 meses, ¿qué pasa con lo que te importa?`, si_no: 'Si no hay consecuencias, valida y califica fuera; no insistas.', si_si: 'Ya hay dolor: conecta el producto a ese costo concreto y cuantifícalo.' },
      { titulo: 'El "no" liberador', explicacion: 'Al darle permiso de decir no, baja la defensa y responde con verdad.', guion: '¿Has renunciado del todo a resolver esto? Si es sí, lo dejamos aquí y seguimos siendo amigos.', si_no: 'Lo niega → hay interés oculto: pregunta qué le gustaría que fuera distinto.', si_si: 'Confirmado NO genuino: cierra con dignidad y deja puerta abierta.' },
      { titulo: 'Caso gemelo', explicacion: 'Prueba social de alguien igual que él para dar permiso a desear el cambio.', guion: 'Un cliente igual a ti pensaba lo mismo; se dio cuenta de que seguía pagando el problema sin darse cuenta. ¿Quieres que te cuente cómo era su situación?', si_no: 'Pivot a la pregunta de dolor con su contexto real.', si_si: 'Ofrece un piloto concreto de bajo compromiso con fecha.' },
    ],
    patrones: [/no me interesa|no lo necesito|no necesito|estamos bien|para qu[eé]|ya tengo|no es para m[ií]|no lo uso|no sirve|no creo|paso|no gracias|no me convence/i],
  },
  {
    id: 'R4', nombre: 'R4 Confianza', tipo: 'Confianza', diez: 'Vendedor + Empresa',
    emocion: 'Desconfianza y miedo a ser engañado otra vez',
    identidad: 'Se ve como alguien con experiencia que no se deja sorprender',
    logica: 'No tiene evidencia suficiente de que entregarás lo prometido',
    contexto: 'No se responde con argumentos de producto: sube el Diez del vendedor y la empresa',
    empatia: 'Probablemente ya te quemaron antes con promesas parecidas; tiene sentido que quieras pruebas.',
    redireccion: '¿Qué evidencia concreta necesitarías ver para sentirte seguro, sin que yo te lo jure?',
    tecnica1: 'Auditoría de acusaciones + transparencia total (precios y límites)',
    tecnica2: 'Credibilidad con dato verificable + prueba pequeña',
    proxima: 'Ofrece una prueba reversible o referencia real; deja que él marque el ritmo.',
    killer: 'No te pido que confíes de palabra; te pido un dato verificable y una prueba donde el riesgo lo controlas tú. ¿Cuál quieres revisar primero?',
    preguntas: ['¿Qué evidencia te daría seguridad?', '¿Cómo preferirías comprobarlo sin riesgo?', '¿Qué sería un buen primer paso para ti?'],
    corta: 'Tiene sentido que quieras pruebas; empecemos por algo que puedas verificar tú mismo.',
    media: 'No necesito que me creas de palabra. Te mostraré un dato verificable y podemos hacer una prueba pequeña y reversible donde tú marcas el ritmo.',
    siguiente: 'Proponle una verificación concreta (referencia, demo, prueba reversible) y una fecha para revisarla.',
    estrategias: (q) => [
      { titulo: 'Auditoría de acusaciones', explicacion: 'Nombres antes que él el miedo a ser estafado y le quitas el arma (Voss).', guion: `Seguro pensarás que "${q}" y que soy como los demás. Te lo digo yo primero: no te pido fe, te pido que compruebes.`, si_no: 'Baja la venta: reconoce su malestar y pregunta qué lo haría sentir a salvo.', si_si: 'Conecta con la prueba verificable que necesite.' },
      { titulo: 'Dato verificable', explicacion: 'Una prueba concreta pesa más que diez adjetivos.', guion: 'Aquí tienes un dato que puedes verificar: [referencia/caso/cifra]. Revísalo con calma y te pregunto después.', si_no: 'Pregunta qué demostración sería suficiente para él.', si_si: 'Avanzan al ritual de prueba pequeña.' },
      { titulo: 'Prueba pequeña y reversible', explicacion: 'Baja el riesgo percibido a un paso mínimo.', guion: 'Te propongo empezar con una prueba acotada; si no cumple lo que digo, no sigues. ¿Te parece que lo revisemos juntos?', si_no: 'Pregunta qué garantía o condición le faltaría para aceptarla.', si_si: 'Define criterios de éxito y fecha de revisión.' },
    ],
    patrones: [/confianza|confiar|garant[ií]a|qu[eé] me garantizas|estafa|me fallaron|suena raro|qu[eé]n es usted|suena demasiado bueno|presionan|desconf[ií]o|no me convencieron|si fuera cierto/i],
  },
  {
    id: 'R5', nombre: 'R5 Miedo a decidir', tipo: 'Confianza', diez: 'Producto / umbral de acción',
    emocion: 'Miedo a equivocarse y a quedar mal frente a otros',
    identidad: 'Se ve como alguien cuidadoso que no decide por impulso',
    logica: 'Necesita más certeza o permiso para actuar; no más información',
    contexto: 'La más común; casi nunca es falta de papeles, es umbral de acción',
    empatia: 'Es una decisión importante y entiendo que quieras pensarla bien, no responder por impulso.',
    redireccion: 'De todo lo que has visto, ¿qué es lo que aún no te termina de cerrar?',
    tecnica1: 'Aislar la duda real + criterio de decisión externo',
    tecnica2: 'Micro-compromiso con fecha legítima y cierre suave',
    proxima: 'Identifica si hay una autoridad externa real (socio, pareja) o si es humo; adapta el siguiente paso.',
    killer: 'Si pudieras quedar seguro de que es la decisión correcta, ¿avanzaríamos hoy? Eso que falta es lo que vamos a resolver ahora.',
    preguntas: ['¿Qué es lo que aún no te cierra?', '¿Qué tendría que pasar para decir que sí?', '¿Qué miraría un experto en tu lugar?'],
    corta: 'Tiene sentido que quieras pensarlo; ¿qué es lo que todavía no te termina de cerrar?',
    media: 'No quiero que decidas por impulso, quiero que decidas con certeza. Dime qué parte es la que aún genera duda y la resolvemos hoy.',
    siguiente: 'Aísla UNA duda concreta y resuélvela en la misma conversación; luego pide un micro-compromiso con fecha.',
    estrategias: (q) => [
      { titulo: 'Aislar la duda real', explicacion: 'No mandes más información: descubre la única duda que bloquea el sí.', guion: `Entiendo que quieras pensarlo por "${q}". De todo lo que vimos, ¿es el precio, el momento o algo que no te cierra del todo?`, si_no: 'Repite la pregunta una vez más con opciones concretas; si sigue vago, es humo.', si_si: 'Trabaja SOLO esa duda; nada de otros argumentos.' },
      { titulo: 'Criterio del experto', explicacion: 'Le quitas la presión de decidir él solo; aclara la duda sin argumentar.', guion: 'Si una persona experta estuviera en tu lugar, ¿qué haría con la información que hoy tienes? ¿Por qué no lo haríamos?', si_no: 'Pregunta qué le falta escuchar para sentirse acompañado.', si_si: 'Acerca el siguiente paso pequeño con fecha.' },
      { titulo: 'Micro-compromiso', explicacion: 'Belfort: sube la certeza y baja el umbral con un paso mínimo, no con presión.', guion: 'No tienes que decidir todo hoy. Lo que sí podemos hacer es [siguiente paso mínimo] con fecha. ¿Te queda el jueves a las 10?', si_no: 'Propón una fecha alternativa concreta y deja de insistir si no la toma.', si_si: 'Pide que él repita el paso y la fecha para cerrar el loop (regla de los 3).' },
    ],
    patrones: [/pensarlo|pensar|lo hablo|consultar|socio|pareja|esposa|esposo|propuesta escrita|m[aá]s adelante|dos d[ií]as|decisi[oó]n grande|no decido|me arrepiento|comprometer|firmar|evaluar|m[aá]ndame todo/i],
  },
  {
    id: 'R6', nombre: 'R6 Comparación', tipo: 'Comparación', diez: 'Producto (diferencial)',
    emocion: 'Lealtad al proveedor actual / miedo a elegir peor',
    identidad: 'Se ve como alguien informado que compara con criterio',
    logica: 'Concluye que la diferencia actual no compensa el cambio',
    contexto: 'Nunca ataques al otro: haz tangible lo que NO obtiene hoy',
    empatia: 'Parece que tienes una relación con lo que ya usas y que valoras no equivocarte al cambiar.',
    redireccion: 'Si hubiera algo que hoy no te da el actual y que sí te ahorrara un problema, ¿qué tendría que ser?',
    tecnica1: 'Elogiar y diferenciar con 1-2 diferencias concretas',
    tecnica2: 'Prueba/piloto sin riesgo + prueba social del giro',
    proxima: 'Si defiende al otro, deja puerta abierta como opción B digna con seguimiento con espacio.',
    killer: 'No te pido que cambies a ciegas; te propongo comparar solo lo que hoy no obtienes. ¿Lo revisamos en 10 minutos con datos?',
    preguntas: ['¿Qué te da hoy tu actual proveedor que no quieres perder?', '¿Qué te gustaría que fuera mejor?', '¿Qué tendría que mostrarte para probar?'],
    corta: 'Entiendo que ya trabajes con alguien; justo por eso no te pido cambiar, te pido comparar lo que hoy no tienes.',
    media: 'Valoro que defiendas tu relación actual. Justo por eso te propongo comparar solo las 2 diferencias que te están costando algo hoy, y decide tú con datos.',
    siguiente: 'Ofrece piloto sin riesgo o comparación concreta acotada en 10 minutos; pide un siguiente paso pequeño.',
    estrategias: (q) => [
      { titulo: 'Elogiar y diferenciar', explicacion: 'Cierra la puerta a atacar al competidor y hace tangible lo que él no obtiene.', guion: `Tiene sentido que valores lo que usas hoy (${q}). Justo por eso te pregunto: ¿qué te gustaría que tu actual proveedor te diera y no te da?`, si_no: 'Si no identifica nada, valida el statu quo y pregunta si hay algo que le pesa igualmente.', si_si: 'Ese delta es tu única diferencia: conecta con ella.' },
      { titulo: 'Prueba social del giro', explicacion: 'Caso real de alguien en su misma situación reduces el riesgo del cambio.', guion: 'Un cliente igual a ti estaba en lo mismo; comparó solo dos cosas y cambió por eso. ¿Te parece si te enseño la comparación real?', si_no: 'Pide ver su criterio de compra y haz que sea específico.', si_si: 'Propón piloto sin compromiso mayor con fecha.' },
      { titulo: 'Opción B digna', explicacion: 'Nunca critiques al otro; si no es hoy, quedas como alternativa seria.', guion: 'No quiero que rompas lo que ya funciona; solo quería mostrarle esto por si algún día quieres comparar. ¿Te escribo en unas semanas?', si_no: 'Respeta la decisión y deja una puerta concreta de seguimiento.', si_si: 'Acuerdan piloto o siguiente paso medible.' },
    ],
    patrones: [/ya tengo proveedor|otro proveedor|trabajo con otro|m[aá]s barato|comparando|otras ofertas|competencia|el otro|mi actual|ya estoy suscrito|lo recomienda|parecido/i],
  },
  {
    id: 'R7', nombre: 'R7 Inercia', tipo: 'Confianza', diez: 'Producto / fricción de cambio',
    emocion: 'Pereza y miedo al costo de cambiar',
    identidad: 'Se ve como alguien con un sistema funcionando que no quiere desarmarlo',
    logica: 'Evalúa el esfuerzo de la transición como alto y el beneficio incierto',
    contexto: 'No es objeción: es fricción. Bajar el costo de cambio es la clave',
    empatia: 'Cambiar de proveedor a estas alturas debe sentirse agotador y con riesgo de romper lo que ya funciona.',
    redireccion: 'Si la transición te tomara casi cero esfuerzo de tu parte, ¿te interesaba al menos probarlo?',
    tecnica1: 'Primer paso mínimo (pilotear 1 caso) + acompañamiento en migración',
    tecnica2: 'Costo de seguir igual, con números',
    proxima: 'Si acepta el piloto, define quién hace la migración y en cuánto tiempo.',
    killer: 'No tienes que cambiar todo mañana: probemos un solo caso con cero esfuerzo tuyo; si funciona, tú decides si seguimos.',
    preguntas: ['¿Qué haría que el cambio te tomara menos esfuerzo?', '¿Cómo probarías solo una parte?', '¿Cuánto te cuesta seguir igual un año más?'],
    corta: 'Entiendo que cambiar da pereza; no te pido migrar todo, solo un caso pilotado por nosotros.',
    media: 'Sé que cambiar un sistema que ya funciona da flojera y miedo. Te propongo probar un solo caso con el esfuerzo de migración de nuestro lado y medirlo.',
    siguiente: 'Acuerda el alcance mínimo del piloto, quién hace la migración y la fecha de revisión de resultados.',
    estrategias: (q) => [
      { titulo: 'Etiquetar la fricción', explicacion: 'Nombrar el cansancio del cambio sin juzgar desactiva la defensa.', guion: `Suena a que "${q}" pesa solo de pensarlo. Si la transición la cargáramos nosotros y solo probaras un pedazo, ¿qué pasaría?`, si_no: 'Pregunta qué le facilitaría el cambio en una escala del 1 al 10.', si_si: 'Define el primer paso mínimo con responsable y fecha.' },
      { titulo: 'Piloto de un caso', explicacion: 'Baja el riesgo de cambio a lo más pequeño que demuestre valor.', guion: 'No migramos todo: probemos un caso, lo medimos dos semanas y decides con datos reales. ¿Te parece justo?', si_no: 'Ajusta el alcance del piloto hasta que diga "eso sí".', si_si: '- Acuerda fechas, métrica y quién lo hace.' },
      { titulo: 'Costo de seguir igual', explicacion: 'Pone números al statu quo para que la pereza tenga un precio.', guion: 'Lo que ya tienes funciona, pero ¿cuánto te está costando al año en tiempo o dinero seguir igual? Comparémoslo con dos semanas de prueba.', si_no: 'Pide un estimado aunque sea conservador; sin número no avanza.', si_si: 'Cierra el piloto con fecha de inicio.' },
    ],
    patrones: [/siempre|as[ií] hemos|papeleta|complicado|riesgoso|si funciona|pereza|migrar|cambiar|capacitar|entender|conozco|lo m[ií]o|me quedo|jubile/i],
  },
  {
    id: 'R8', nombre: 'R8 Mala experiencia', tipo: 'Mala experiencia', diez: 'Empresa / Confianza',
    emocion: 'Dolor por traición pasada y miedo a repetirlo',
    identidad: 'Se ve como alguien que ya fue víctima y ahora desconfía por experiencia',
    logica: 'Cree que el patrón se repetirá, aunque sea otro proveedor',
    contexto: 'No defiendas primero tu empresa: reconoce el daño y luego muestra lo que cambió',
    empatia: 'Lamento mucho que hayas pasado por eso; es lógico que no quieras volver a vivir algo parecido.',
    redireccion: '¿Qué tendría que ser distinto esta vez para que te sintieras protegido?',
    tecnica1: 'Reconocer el daño sin excusas + diferencia verificable',
    tecnica2: 'Prueba pequeña reversible + referencias reales',
    proxima: 'Ofrece una prueba pequeña con garantía explícita y referencia contactable.',
    killer: 'No te voy a decir que "esta vez es distinto"; te pido comprobar con una prueba pequeña y un responsable con nombre. ¿Lo probamos?',
    preguntas: ['¿Qué es lo que te pasó exactamente?', '¿Qué tendría que ser distinto esta vez?', '¿Cómo lo comprobarías con poco riesgo?'],
    corta: 'Lamento que hayas pasado por eso; entiendo que quieras una prueba concreta de que esta vez es distinto.',
    media: 'Lo que viviste no debió pasar y no te voy a pedir fe. Te propongo una prueba acotada, una diferencia verificable y un responsable con nombre. ¿Te lo muestro?',
    siguiente: 'Acuerda una prueba pequeña reversible y una referencia/verificación concreta con fecha.',
    estrategias: (q) => [
      { titulo: 'Validar el daño', explicacion: 'Voss: etiqueta y valida la experiencia antes de defenderte; si no, se activa la defensa.', guion: `Lamento lo que viviste con "${q}"; no debió pasar. ¿Qué es lo que más te dolió de esa vez?`, si_no: 'Sigue escuchando sin defenderte ni excusarte; toma notas mentales.', si_si: 'Conecta con la diferencia verificable que responderá a eso exacto.' },
      { titulo: 'Qué cambió, verificable', explicacion: 'Suena a excusa cualquier promesa; un cambio concreto con nombre y dato sí se cree.', guion: 'Esto es lo que hicimos distinto desde ese caso: [cambio verificable concreto]. Te doy el dato para que lo compruebes tú mismo.', si_no: 'Pregunta qué evidencia le haría sentir riesgo controlado.', si_si: 'Propón prueba acotada con condiciones por escrito.' },
      { titulo: 'Prueba reversible + referencia', explicacion: 'Riesgo acotado más gente real contactable destruye el miedo a repetir el daño.', guion: 'Probemos con algo pequeño y reversible; si no cumple, no sigues. Y aquí tienes una referencia real que vivió mejor. ¿Te parece?', si_no: 'Reduce aún más el riesgo: sin pago, sin compromiso largo, con salida clara.', si_si: 'Define criterios de salida y fecha de revisión.' },
    ],
    patrones: [/me fallaron|me estafaron|p[eé]simo|fue mal|mala experiencia|no cumplieron|postventa|reclamo|me cobraron de m[aá]s|se demoraron|sin soporte|garant[ií]a era humo|me trataron mal|me hizo perder/i],
  },
];

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function pickRoots(text: string): RootDef[] {
  const n = normalize(text);
  const scored = ROOTS.map(r => {
    let score = r.patrones.reduce((acc, p) => acc + (p.test(n) ? 1 : 0), 0);
    if (r.id === 'R6' && /proveedor|compar|otro|actual|competencia/.test(n)) { score += 3; }
    if (r.id === 'R5' && /pensar|socio|pareja|hablar/.test(n)) { score += 2; }
    if (r.id === 'R4' && /garant|confianza|estaf|fallaron/.test(n)) { score += 2; }
    return { r, score };
  });
  const hits = scored.filter(x => x.score > 0).sort((a, b) => b.score - a.score).map(x => x.r);
  return hits.length ? hits : [ROOTS[4]]; // default: R5 (más común) si no hay patrón claro
}

function buildLocal(text: string): CloserAnalysis {
  const clean = text.trim().replace(/\s+/g, ' ');
  const picked = pickRoots(clean);
  const primary = picked[0];
  const secondary = picked[1];
  const isQuestion = /[?¿]|^c[oó]mo|c[oó]mo respond|qu[eé] hago|ay[uú]dame|qu[eé] le digo|dime|c[oó]mo cierro|estrategia|guion/i.test(clean);
  const brief = classifyCloser(clean);
  const sub = brief.subcases[0];
  const subPregs = sub?.preguntas?.length ? sub.preguntas.slice(0, 3) : primary.preguntas;
  const subInsight = sub?.insight || '';
  const subCreencia = sub?.creencia || '';
  const subRuta = sub?.ruta || `${primary.tecnica1}, luego ${primary.tecnica2}`;
  const prod = brief.producto;
  const ctx = brief.contexto;

  const estrategias = primary.estrategias(clean);
  if (secondary) {
    const sec = secondary.estrategias(clean)[0];
    if (sec && estrategias.length < 4) { estrategias.push(sec); }
  }

  const diagnostico = isQuestion
    ? `Tu consulta "${clean}" apunta sobre todo a ${primary.nombre.toLowerCase()} (${primary.diez}). ${primary.logica}. La jugada: ${primary.tecnica1}, después ${primary.tecnica2}.`
    : `Cuando el cliente dice "${clean}", la raíz probable es ${primary.nombre} y el Diez en duda es ${primary.diez}. ${primary.logica}. Puede ser pantalla de humo: haz smoke-test antes de argumentar.  protocolo: etiqueta la emoción, aísla la raíz y cierra con un avance pequeño.`;

  const guion_principal = `${primary.empatia} ${primary.redireccion}`.trim();
  const etiquetas = [
    `Parece que "${clean}" te preocupa de verdad.`,
    'Suena a que quieres cuidar bien esta decisión antes de moverte.',
    'Huele a que no quieres equivocarte con esto.',
    'Da la impresión de que esto te importa más de lo que dejas ver.',
  ];
  const continuidad: CloserContinuidad[] = [
    { si_cliente_dice: 'Sí… la idea me hace sentido', que_responder: `Perfecto. Entonces lo único que queda es ver cómo avanzar. ${primary.preguntas[1]}` },
    { si_cliente_dice: 'Sí, pero… (repite la objeción)', que_responder: `Te entiendo. Puede que esa no sea la objeción real; déjame preguntarte: ${primary.preguntas[0]}` },
    { si_cliente_dice: 'No, gracias / no me interesa', que_responder: `Perfecto, respeto tu decisión. Solo para no insistir mal: ${primary.preguntas[2]}` },
    { si_cliente_dice: 'Déjame pensarlo / lo hablo con alguien', que_responder: 'Tiene sentido. ¿Qué sería lo único que necesitas tener claro para decidirlo con calma?' },
  ];
  const tecnicas: CloserTecnica[] = [
    { nombre: 'Etiqueta de emoción + reencuadre', uso: `Nombra la emoción con sus palabras (${primary.empatia}) y redirige con certeza.` },
    { nombre: 'Loop de certeza + prueba social', uso: primary.redireccion },
  ];
  const niveles_certeza = {
    asesor: primary.id === 'R4' ? 4 : 7,
    marca: primary.id === 'R8' || primary.id === 'R4' ? 4 : 6,
    producto: primary.id === 'R1' || primary.id === 'R3' || primary.id === 'R7' ? 4 : 6,
  };
  const data_tecnica = `${isQuestion ? `Consulta general sobre "${clean}"` : `Objeción "${clean}"`}: raíz probable ${primary.nombre} (${primary.diez}). ${
    niveles_certeza.asesor <= 4 || niveles_certeza.marca <= 4 || niveles_certeza.producto <= 4
      ? `La certeza más baja está en ${niveles_certeza.asesor <= 4 ? 'asesor' : niveles_certeza.marca <= 4 ? 'marca' : 'producto'}; súbela antes de cerrar.`
      : 'Aprieta la certeza del nivel más flojo y haz smoke-test para saber si es humo o dolor real.'
  } Ruta: ${primary.tecnica1} → ${primary.tecnica2}.`;
  const proximas_objeciones: CloserSiguienteObjecion[] = [
    { objecion: secondary ? `${secondary.tipo} (derivada de la objeción)` : primary.proxima, respuesta: `${secondary ? secondary.empatia + ' ' + secondary.redireccion : primary.empatia + ' ' + primary.redireccion}` },
    { objecion: 'Lo voy a pensar / lo hablo con mi socio', respuesta: 'Parece que quieres decidir con calma, y me parece bien. ¿Qué parte es la que todavía no termina de cerrar?' },
  ];
  const momentos_cierre = [
    `Si pregunta por plazos, condiciones o detalles → está comprando: "${primary.siguiente}"`,
    `Si dice que le gusta la idea o hace una pregunta en positivo → avanza con fecha: "${primary.preguntas[2]}"`,
    'Si guarda silencio o duda → no llenes el silencio: baja la voz y espera; luego pregunta "¿Qué te pasa por la cabeza?".',
  ];
  const tono = 'Etiqueta con voz calmada y baja; en el puente sube un punto la certeza y mantén ritmo pausado; haz una micro-pausa antes de la pregunta.';
  const analisis_conversacion = {
    tecnico_comercial: `${primary.tipo}${sub ? ` · ${sub.nombre}` : ''}: ${primary.logica}. ${prod ? `Producto: ${prod.nombre} (${prod.dolor}; unidad: ${prod.unidad}).` : ''}${ctx ? ` Contexto: ${ctx.nombre} (${ctx.regla})` : ''} Ruta: ${subRuta}.`,
    emocional_tono: `${primary.emocion}. Responde con voz calmada y cercana.`,
    perfil_cliente: primary.identidad,
    probabilidad_justificacion: sub ? `Subcaso: ${sub.nombre}. Aún conversa = interés latente.` : 'Objeción temprana: mientras siga conversando hay interés latente.',
    cortina_humo: primary.id === 'R3' || primary.id === 'R8'
      ? 'No — dolor real: usa la ruta de su raíz y valida antes de argumentar.'
      : 'Sí — certeza baja: sube el nivel más flojo (asesor/marca/producto) antes de discutir el precio.',
    etapa: primary.id === 'R1' || primary.id === 'R6'
      ? 'Objeción / Ciclos — el cliente frena por percepción de valor; toca reencuadrar a valor antes de ceder.'
      : 'Objeción / Ciclos — detecta si es humo o real y avanza con un micro-compromiso.',
  };
  const valor_premium = `${subInsight || primary.logica} ${prod ? `Piénsalo en ${prod.unidad} (${prod.dolor}).` : ''} ${primary.tecnica2}.`.trim();
  const puente_cierre = `Si pudiéramos resolver esto que te frena, ¿qué te detendría para avanzar hoy?`;
  const accion_directa = `${primary.siguiente}${ctx ? ` ${ctx.regla}` : ''}`;
  const versiones = {
    directa: `${primary.empatia} ${subInsight || primary.media} ${subPregs[1] || primary.preguntas[1]}`,
    empatica: `${subCreencia ? `Huele a que ${subCreencia.toLowerCase().replace(/"/g, '')}` : subPregs[0] || primary.preguntas[0]}. ${primary.redireccion}`,
  };
  const citas_clave = [
    'Toda objeción es una cortina de humo de inseguridad.',
    'No se trata de presionar, se trata de aumentar certeza.',
  ];

  return {
    tipo_objecion: isQuestion ? 'Consulta general' : primary.tipo,
    raiz: secondary ? `${primary.nombre} + ${secondary.nombre}` : primary.nombre,
    sentimiento_cliente: primary.emocion,
    arquetipo_cliente: primary.identidad,
    nivel_confianza: primary.id === 'R4' || primary.id === 'R8' ? 'Bajo' : 'Medio',
    probabilidad_cierre: primary.id === 'R3' ? 30 : primary.id === 'R5' ? 45 : secondary ? 55 : 65,
    niveles_certeza,
    analisis_conversacion,
    data_tecnica,
    valor_premium,
    puente_cierre,
    accion_directa,
    versiones,
    citas_clave,
    diagnostico,
    guion_principal,
    etiquetas,
    tono,
    respuesta_corta: primary.corta,
    respuesta_media: primary.media,
    preguntas_calibradas: [...subPregs],
    continuidad,
    tecnicas,
    proximas_objeciones,
    momentos_cierre,
    analisis_4d: {
      logica: primary.logica,
      emocion: primary.emocion,
      identidad: primary.identidad,
      contexto: primary.contexto,
    },
    playbook: {
      paso1: { empatia: primary.empatia, redireccion: primary.redireccion },
      paso2: { tecnica1: primary.tecnica1, tecnica2: primary.tecnica2 },
      paso3: { proxima_jugada: primary.proxima },
      paso4: { frase_killer: primary.killer },
    },
    estrategias,
    siguiente_paso: primary.siguiente,
    motor: 'local',
  };
}

/* ─────────────────────────── OpenAI ─────────────────────────── */

function asString(v: any, fallback = ''): string {
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
}

function clampScore(v: any, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(10, Math.round(n))) : fallback;
}

function normalizeAnalysis(raw: any, fallback: CloserAnalysis): CloserAnalysis {
  if (!raw || typeof raw !== 'object') { return fallback; }
  const preguntasRaw = Array.isArray(raw.preguntas_calibradas) ? raw.preguntas_calibradas : [];
  const preguntas = preguntasRaw.map((q: any) => String(q).trim()).filter(Boolean).slice(0, 5);
  const estRaw = Array.isArray(raw.estrategias) ? raw.estrategias : [];
  const estrategias: CloserStrategy[] = estRaw.map((e: any) => ({
    titulo: asString(e?.titulo, 'Estrategia'),
    explicacion: asString(e?.explicacion),
    guion: asString(e?.guion),
    si_no: asString(e?.si_no),
    si_si: asString(e?.si_si),
  })).filter((e: CloserStrategy) => e.titulo && (e.explicacion || e.guion));
  const pb = raw.playbook || {};
  const prob = Number(raw.probabilidad_cierre);
  const etiquetasRaw = Array.isArray(raw.etiquetas) ? raw.etiquetas : [];
  const etiquetas = etiquetasRaw.map((e: any) => String(e).trim()).filter(Boolean).slice(0, 4);
  const continuidadRaw = Array.isArray(raw.continuidad) ? raw.continuidad : [];
  const continuidad: CloserContinuidad[] = continuidadRaw.map((c: any) => ({
    si_cliente_dice: asString(c?.si_cliente_dice),
    que_responder: asString(c?.que_responder),
  })).filter((c: CloserContinuidad) => c.si_cliente_dice && c.que_responder).slice(0, 4);
  const tecnicasRaw = Array.isArray(raw.tecnicas) ? raw.tecnicas : [];
  const tecnicas: CloserTecnica[] = tecnicasRaw.map((t: any) => ({
    nombre: asString(t?.nombre),
    uso: asString(t?.uso),
  })).filter((t: CloserTecnica) => t.nombre).slice(0, 5);
  const proxRaw = Array.isArray(raw.proximas_objeciones) ? raw.proximas_objeciones : [];
  const proximas_objeciones: CloserSiguienteObjecion[] = proxRaw.map((o: any) => ({
    objecion: asString(o?.objecion),
    respuesta: asString(o?.respuesta),
  })).filter((o: CloserSiguienteObjecion) => o.objecion && o.respuesta).slice(0, 3);
  const momentosRaw = Array.isArray(raw.momentos_cierre) ? raw.momentos_cierre : [];
  const momentos_cierre = momentosRaw.map((m: any) => String(m).trim()).filter(Boolean).slice(0, 4);
  const ac = raw.analisis_conversacion || {};
  const verRaw = raw.versiones || {};
  const citasRaw = Array.isArray(raw.citas_clave) ? raw.citas_clave : [];
  const citas_clave = citasRaw.map((c: any) => String(c).trim()).filter(Boolean).slice(0, 4);
  const paso1 = raw.paso1 || {};
  const paso2 = raw.paso2 || {};
  const paso3 = raw.paso3 || {};
  const paso4 = raw.paso4 || {};
  const etiquetasPaso = Array.isArray(paso3.etiquetas) ? paso3.etiquetas : [];
  const preguntasPaso = Array.isArray(paso3.preguntas_calibradas) ? paso3.preguntas_calibradas : [];
  const corta = asString(paso1.corta, asString(raw.respuesta_corta, fallback.respuesta_corta));
  const extendida = asString(paso1.extendida, asString(raw.respuesta_media, fallback.respuesta_media));
  const valorPremium = asString(paso2.valor_premium, asString(raw.valor_premium, fallback.valor_premium));
  const puenteCierre = asString(paso3.puente_cierre, asString(raw.puente_cierre, fallback.puente_cierre));
  const accionDirecta = asString(paso4.accion, asString(raw.accion_directa, fallback.accion_directa));

  return {
    tipo_objecion: asString(raw.tipo_objecion, fallback.tipo_objecion),
    raiz: asString(raw.raiz, fallback.raiz),
    sentimiento_cliente: asString(raw.sentimiento_cliente, fallback.sentimiento_cliente),
    arquetipo_cliente: asString(raw.arquetipo_cliente, fallback.arquetipo_cliente),
    nivel_confianza: asString(raw.nivel_confianza, fallback.nivel_confianza),
    probabilidad_cierre: Number.isFinite(prob) ? Math.max(1, Math.min(100, Math.round(prob))) : fallback.probabilidad_cierre,
    niveles_certeza: {
      asesor: clampScore(raw.niveles_certeza?.asesor, fallback.niveles_certeza.asesor),
      marca: clampScore(raw.niveles_certeza?.marca, fallback.niveles_certeza.marca),
      producto: clampScore(raw.niveles_certeza?.producto, fallback.niveles_certeza.producto),
    },
    analisis_conversacion: {
      tecnico_comercial: asString(ac.tecnico_comercial, fallback.analisis_conversacion.tecnico_comercial),
      emocional_tono: asString(ac.emocional_tono, fallback.analisis_conversacion.emocional_tono),
      perfil_cliente: asString(ac.perfil_cliente, fallback.analisis_conversacion.perfil_cliente),
      probabilidad_justificacion: asString(ac.probabilidad_justificacion, fallback.analisis_conversacion.probabilidad_justificacion),
      cortina_humo: asString(ac.cortina_humo, fallback.analisis_conversacion.cortina_humo),
      etapa: asString(ac.etapa, fallback.analisis_conversacion.etapa),
    },
    data_tecnica: asString(raw.data_tecnica, fallback.data_tecnica),
    valor_premium: valorPremium,
    puente_cierre: puenteCierre,
    accion_directa: accionDirecta,
    versiones: {
      directa: asString(verRaw.directa, fallback.versiones.directa),
      empatica: asString(verRaw.empatica, fallback.versiones.empatica),
    },
    citas_clave: citas_clave.length ? citas_clave : fallback.citas_clave,
    diagnostico: asString(raw.diagnostico, asString(raw.data_tecnica, fallback.diagnostico)),
    guion_principal: asString(raw.guion_principal, fallback.guion_principal),
    etiquetas: etiquetas.length ? etiquetas : (etiquetasPaso.length ? etiquetasPaso.map((e: any) => String(e).trim()).filter(Boolean).slice(0, 4) : fallback.etiquetas),
    tono: asString(raw.tono, fallback.tono),
    respuesta_corta: corta,
    respuesta_media: extendida,
    preguntas_calibradas: preguntas.length ? preguntas : (preguntasPaso.length ? preguntasPaso.map((q: any) => String(q).trim()).filter(Boolean).slice(0, 5) : fallback.preguntas_calibradas),
    continuidad: continuidad.length ? continuidad : fallback.continuidad,
    tecnicas: tecnicas.length ? tecnicas : fallback.tecnicas,
    proximas_objeciones: proximas_objeciones.length ? proximas_objeciones : fallback.proximas_objeciones,
    momentos_cierre: momentos_cierre.length ? momentos_cierre : fallback.momentos_cierre,
    analisis_4d: {
      logica: asString(raw.analisis_4d?.logica, fallback.analisis_4d.logica),
      emocion: asString(raw.analisis_4d?.emocion, fallback.analisis_4d.emocion),
      identidad: asString(raw.analisis_4d?.identidad, fallback.analisis_4d.identidad),
      contexto: asString(raw.analisis_4d?.contexto, fallback.analisis_4d.contexto),
    },
    playbook: {
      paso1: {
        empatia: asString(pb?.paso1?.empatia, fallback.playbook.paso1.empatia),
        redireccion: asString(pb?.paso1?.redireccion, fallback.playbook.paso1.redireccion),
      },
      paso2: {
        tecnica1: asString(pb?.paso2?.tecnica1, fallback.playbook.paso2.tecnica1),
        tecnica2: asString(pb?.paso2?.tecnica2, fallback.playbook.paso2.tecnica2),
      },
      paso3: { proxima_jugada: asString(pb?.paso3?.proxima_jugada, fallback.playbook.paso3.proxima_jugada) },
      paso4: { frase_killer: asString(raw.frase_killer, asString(pb?.paso4?.frase_killer, fallback.playbook.paso4.frase_killer)) },
    },
    estrategias: estrategias.length ? estrategias.slice(0, 4) : fallback.estrategias,
    siguiente_paso: asString(raw.siguiente_paso, fallback.siguiente_paso),
    motor: 'openai',
  };
}

function extractJson(text: string): any {
  const trimmed = text.trim().replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/```$/i, '').trim();
  try { return JSON.parse(trimmed); } catch { /* try substring */ }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(trimmed.slice(start, end + 1)); } catch { /* ignore */ }
  }
  return null;
}

export async function analyzeCloser(query: string, history: CloserHistoryItem[] = [], signal?: AbortSignal): Promise<CloserAnalysis> {
  const fallback = buildLocal(query);
  const key = getApiKey();
  if (!key) { return fallback; }

  const historyMsgs = history.slice(-8).map(h => ({
    role: h.role === 'assistant' ? 'assistant' : 'user',
    content: h.content,
  }));

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: getModel(),
        temperature: 0.85,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `${SYSTEM_PROMPT}\n\n═══ CASO DETECTADO (matriz raíz × disfraz × categoría de producto × contexto) ═══\n${classifyCloser(query).briefing}\n(Usa esto para profundizar y diferenciar la respuesta; NO muestres estas etiquetas internas ni las menciones tal cual.)` },
          ...historyMsgs,
          { role: 'user', content: query },
        ],
      }),
      signal,
    });
    if (!res.ok) { throw new Error(`OpenAI HTTP ${res.status}`); }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    const parsed = extractJson(typeof content === 'string' ? content : '');
    return normalizeAnalysis(parsed, fallback);
  } catch (err: any) {
    if (err?.name === 'AbortError') { throw err; }
    return fallback;
  }
}

export function hasCloserKey(): boolean {
  return Boolean(getApiKey());
}
