/* Base compacta de casos y rutas para el Closer Elite (destilada de la red de
   objeciones de VoiceCast Lab: 8 raíces, disfraces locales, 16 categorías de
   producto y 14 contextos). Sirve para orientar al motor y variar respuestas. */

export interface CloserSubcase {
  root: string;
  id: string;
  nombre: string;
  creencia: string;
  insight: string;
  ruta: string;
  preguntas: string[];
  patrones: RegExp[];
}

export interface CloserProductCat {
  nombre: string;
  dolor: string;
  unidad: string;
  patrones: RegExp[];
}

export interface CloserContext {
  nombre: string;
  ritmo: string;
  regla: string;
  patrones: RegExp[];
}

export interface CloserBriefing {
  roots: string[];
  subcases: CloserSubcase[];
  producto?: CloserProductCat;
  contexto?: CloserContext;
  briefing: string;
}

function norm(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export const SUBCASES: CloserSubcase[] = [
  // R1 Dinero
  { root: 'R1', id: 'r1-valor', nombre: 'Precio percibido vs valor', creencia: '"Es demasiado caro para lo que es"', insight: 'El precio solo duele cuando el valor no se ve; el costo real es seguir con el problema o volver a comprar barato en poco tiempo.', ruta: 'Reencuadre a valor + costo de no decidir (no bajar precio)', preguntas: ['¿Qué tendría que pasar para que el precio deje de frenar?', '¿Cuánto te cuesta hoy no resolverlo?', '¿Con qué lo estás comparando exactamente?'], patrones: [/caro|costoso|precio alto|muy elevado|vale tanto|no vale|sobrevalorado|exagerado/] },
  { root: 'R1', id: 'r1-barato', nombre: 'Comparación con más barato', creencia: '"Uno más barato me da lo mismo"', insight: 'Lo barato se paga dos veces: el costo no es el precio de compra sino el costo por año de uso, fallas y reposición.', ruta: 'Comparación costo por uso/año + costo de recompra', preguntas: ['¿Qué incluye el más barato que estás mirando?', '¿Cuánto dura y cuánto te cuesta reponerlo?', '¿Qué pasa si falla justo cuando más lo necesitas?'], patrones: [/mas barato|otro.*barato|mitad de precio|economico|lo consegui mas barato|barat[oi]s?|en otra parte|otro me deja/] },
  { root: 'R1', id: 'r1-presupuesto', nombre: 'Presupuesto / flujo', creencia: '"No hay dinero para esto"', insight: 'No es falta total de dinero: es prioridad y flujo; si hay retorno claro, se busca condición/plan, no excusa.', ruta: 'Reencuadre ROI + plan de pago/condiciones por decisión y fecha', preguntas: ['¿Qué parte del presupuesto es la que no cuadra?', '¿Cómo encajaría esto si se paga solo en X meses?', '¿Qué pasaría si esperas un trimestre más?'], patrones: [/presupuesto|no me alcanza|no tengo dinero|no puedo pagar|cuota|prima|financi|este mes|sueldo|flujo de caja|sin plata/] },
  { root: 'R1', id: 'r1-aprobacion', nombre: 'Aprobación de un tercero', creencia: '"Mi socio/esposa no pagaría eso"', insight: 'El que paga no es el único que decide: el tercero necesita entender riesgo y retorno con sus propias palabras.', ruta: 'Vender al decisor ausente: argumento de riesgo/retorno para él + puente para involucrarlo', preguntas: ['¿Qué le importa más a esa persona: el costo o el riesgo?', '¿Qué datos necesitaría para dar luz verde?', '¿Cuándo podemos revisarlo con él/ella?'], patrones: [/socio.*no|esposa.*no|marido.*no|jefe.*no|no me lo aprueba|no me lo autoriza|no va a pagar/] },
  { root: 'R1', id: 'r1-descuento', nombre: 'Pide descuento', creencia: '"Si no baja el precio, no vale la pena"', insight: 'Un descuento sin condición le dice al cliente que el precio anterior era mentira; una condición por decisión conserva el valor.', ruta: 'Condición a cambio de decisión/fecha/volumen (nunca rebaja gratis)', preguntas: ['¿Qué condición podrías cumplir hoy para hacerlo viable?', '¿Qué te da más tranquilidad: pagar menos o comprar mejor?', '¿Si ajustamos condiciones, avanzas hoy?'], patrones: [/descuento|rebaja|me lo dejas en|menos precio|baja el precio|haces precio|alguna rebajita/] },
  // R2 Tiempo
  { root: 'R2', id: 'r2-humo', nombre: 'Tiempo como cortina de humo', creencia: '"No es el momento"', insight: 'Si la idea no le importa, nunca habrá tiempo; si le importa, el tiempo se encuentra.', ruta: 'Smoke-test + micro-compromiso con fecha fija', preguntas: ['¿La idea en sí te hace sentido, aunque sea otro momento?', '¿Qué tendría que pasar para que fuera buen momento?', '¿Te queda jueves o viernes para 15 minutos?'], patrones: [/no tengo tiempo|no es el momento|mas adelante|llamame|te aviso|despues te digo|estoy a full|ocupad[oa]s?|sin tiempo|no puedo atender|ya me estoy iendo|en otro momento/] },
  { root: 'R2', id: 'r2-agenda', nombre: 'Agenda real / está de paso', creencia: '"De verdad estoy saturado ahora"', insight: 'El que respeta su tiempo respeta una micro-sesión con fecha: no le pides una hora, le devuelves minutos.', ruta: 'Valor en 90 segundos + micro-compromiso con hora concreta', preguntas: ['¿Cuál es el mejor horario para 15 minutos?', '¿Qué día te queda más liviano?', '¿Te agendo el jueves a las 10?'], patrones: [/viaje|de viaje|reunion|ya salgo|viene un cliente|estoy reunido|hasta la proxima semana|fin de mes|despues de las fiestas|en la tarde|esta semana no/] },
  { root: 'R2', id: 'r2-implementacion', nombre: 'Le falta tiempo para implementar', creencia: '"No tengo tiempo de ponerlo en marcha"', insight: 'El miedo real es la carga operativa; si la transición la haces tú, el cambio pesa cero.', ruta: 'Quitar fricción: demo/implementación hecha por ti + piloto de un solo caso', preguntas: ['¿Cuánto tiempo crees que te tomaría si nosotros lo hacemos contigo?', '¿Qué tarea te quitaría más tiempo el primer día?', '¿Probamos solo un pedazo que no te quite tiempo?'], patrones: [/implementar|configurar|puesta en marcha|capacitar|papeleo|tarda mucho|no tengo tiempo de implementar|todo el dia/] },
  // R3 Necesidad
  { root: 'R3', id: 'r3-defensa', nombre: 'No me interesa (defensa)', creencia: '"No lo necesito, estoy bien"', insight: 'El "no me interesa" suele ser defensa: si no le duele, no lo necesita; si le duele, hay una brecha que no está mirando.', ruta: 'Pregunta de dolor + brecha futuro vs estado actual', preguntas: ['¿Qué pasa hoy si nada cambia en seis meses?', '¿Has renunciado del todo a resolver esto?', '¿Qué te gustaría que fuera distinto?'], patrones: [/no me interesa|no gracias|paso|no creo|no es para mi|no lo necesito|no lo uso|para que|no sirve/] },
  { root: 'R3', id: 'r3-conformidad', nombre: 'Conformidad con lo actual', creencia: '"Con lo que tengo me alcanza"', insight: 'Conformarse no es lo mismo que estar bien: hay un costo silencioso que no aparece en la factura.', ruta: 'Costo silencioso + caso de alguien igual que cambió', preguntas: ['¿Qué es lo que no te está costando hoy pero mañana sí?', '¿En qué te limita lo que usas hoy?', '¿Qué tendría que cambiar para que deje de alcanzarte?'], patrones: [/estamos bien asi|con lo que tengo|ya tengo uno|ya tengo algo|no lo necesito|me arreglo|me defiendo/] },
  // R4 Confianza
  { root: 'R4', id: 'r4-estafa', nombre: 'Ya me fallaron antes', creencia: '"Todos son iguales / me van a estafar"', insight: 'No pide garantías, pide no sentir el mismo dolor otra vez; el riesgo se baja con prueba pequeña y control suyo.', ruta: 'Validar el daño + transparencia total + prueba reversible', preguntas: ['¿Qué fue lo que te falló exactamente?', '¿Qué evidencia te daría seguridad?', '¿Cómo preferirías comprobarlo sin riesgo?'], patrones: [/me fallaron|me estafaron|me quemaron|prometieron|no cumplieron|ya me paso|mala experiencia|garantia.*humo|postventa|reclamo/] },
  { root: 'R4', id: 'r4-credibilidad', nombre: 'Credibilidad / legitimidad', creencia: '"Suena demasiado bueno para ser cierto"', insight: 'Una promesa no se cree; un dato verificable sí. Cuanto más específico sea el límite, más creíble es el beneficio.', ruta: 'Dato verificable + límites explícitos + referencia real', preguntas: ['¿Qué tendría que ser verificable para creerte?', '¿Qué te haría desconfiar más?', '¿Quieres ver un caso real y hablar con esa persona?'], patrones: [/quien es usted|suena demasiado bueno|si fuera cierto|empresa chica|cuanto llevan|nadie me recomendo|suena raro|es seguro|conf[ií]o/] },
  { root: 'R4', id: 'r4-presion', nombre: 'Miedo a que lo presionen', creencia: '"Me quieren vender sea como sea"', insight: 'Bajar la presión sube la confianza: dale el "no" fácil y bajará la guardia.', ruta: 'Apertura sin presión + el "no" liberador + ritmo del cliente', preguntas: ['¿Te has sentido presionado a decidir?', '¿Qué ritmo te acomoda para revisar esto?', '¿Te sirve que te muestre solo lo importante y lo decides tú?'], patrones: [/me presionan|tanto apuro|tan rapido|me estan vendiendo|me estas insistiendo|ya me dijeron|quiero pensarlo sin presion/] },
  // R5 Miedo a decidir
  { root: 'R5', id: 'r5-pensar', nombre: 'Lo voy a pensar', creencia: '"Necesito más tiempo para decidir"', insight: 'Casi nunca es falta de tiempo ni de información: es una duda concreta que no se ha nombrado.', ruta: 'Aislar la duda real (una sola) + criterio de decisión + micro-compromiso con fecha', preguntas: ['De todo lo visto, ¿qué es lo que aún no te cierra?', '¿Qué tendría que pasar para decir que sí?', '¿Qué miraría un experto en tu lugar?'], patrones: [/lo voy a pensar|pensarlo|en frio|lo medito|lo pienso|dame tiempo|no decido sin|decision grande|no decido por impulso|prefiero esperar/] },
  { root: 'R5', id: 'r5-consultar', nombre: 'Lo hablo con socio/pareja/jefe', creencia: '"Necesito permiso o consenso de otro"', insight: 'Puede ser humo o autoridad real: si es real, vende al decisor con sus criterios; si es humo, falta certeza en ti/producto.', ruta: 'Smoke-test de autoridad + argumento para el decisor + reunión de 3 vías', preguntas: ['¿Qué criterio usaría esa persona para aprobarlo?', '¿Qué le generaría duda a él/ella?', '¿Cuándo podemos revisarlo los tres?'], patrones: [/socio|esposa|esposo|pareja|marido|familia|jefe|consultar|hablarlo|lo comento|lo veo con mi|aprobacion/] },
  { root: 'R5', id: 'r5-papeles', nombre: 'Mándame propuesta escrita', creencia: '"Con más información me convencen"', insight: 'Publicar el "mándame todo" suele ser salida elegante: si no hay avance hoy, el documento queda sin leer.', ruta: 'Dosis justa de información + micro-compromiso de revisión con fecha', preguntas: ['¿Qué parte de la propuesta es la que realmente necesitas ver?', '¿Qué decisión tomarías después de leerla?', '¿Qué día revisamos dudas en 10 minutos?'], patrones: [/por escrito|mandame|propuesta escrita|env[ií]ame|mandame todo|documento|dos dias|estudiar|lo reviso|informacion completa|pdf/] },
  { root: 'R5', id: 'r5-miedo-error', nombre: 'Miedo a equivocarse', creencia: '"Y si me arrepiento o quedo mal"', insight: 'El miedo no es al producto, es a la responsabilidad de haber elegido mal; el riesgo se acota con reversibilidad y evidencia.', ruta: 'Hacer reversible la decisión + prueba/piloto con salida clara', preguntas: ['¿Qué es lo peor que te podría pasar si decides?', '¿Cómo lo haríamos reversible para que estés tranquilo?', '¿Qué deja de ser verdad si lo probamos antes?'], patrones: [/y si me arrepiento|me equivoco|quedo mal|me da miedo|reversible|pagu[eé]|no me sirva|perdida|riesgo/] },
  // R6 Comparación
  { root: 'R6', id: 'r6-proveedor', nombre: 'Ya tiene proveedor', creencia: '"Estoy bien con el proveedor que tengo"', insight: 'No se compite atacando al actual: se muestra lo que él NO obtiene hoy, con respeto por lo que ya funciona.', ruta: 'Elogiar y diferenciar 1-2 diferencias concretas + piloto sin riesgo', preguntas: ['¿Qué te gustaría que tu proveedor actual te diera y no te da?', '¿Qué te está costando hoy quedarte igual?', '¿Qué tendría que probar para que valga la pena comparar?'], patrones: [/ya tengo proveedor|trabajo con otro|mi proveedor|mi actual|ya estoy suscrito|con el que tengo|me da confianza|me visitan mas|el otro me fia/] },
  { root: 'R6', id: 'r6-marca', nombre: 'El otro tiene más marca/garantía', creencia: '"La marca conocida es más segura"', insight: 'La marca es un atajo mental para reducir riesgo; hay que igualar esa señal con evidencia concreta y respaldo verificable.', ruta: 'Demostrar respaldo/garantía real + prueba social del mismo giro', preguntas: ['¿Qué te da esa marca que es indispensable para ti?', '¿Cómo evaluarías una garantía real y verificable?', '¿Qué caso real te demostraría que hay respaldo igual o mejor?'], patrones: [/mejor marca|mas conocido|el otro me da mas garantia|mas local|el otro es mas rapido|me provee asesor|ya tiene nombre/] },
  { root: 'R6', id: 'r6-comparando', nombre: 'Está comparando opciones', creencia: '"Todavía no me convencen, sigo mirando"', insight: 'El que compara todavía no decidió; gana quien le da el criterio correcto de evaluación (y quién lo acompaña en aplicarlo).', ruta: 'Enseñar qué 2-3 criterios importan de verdad y comparar juntos', preguntas: ['¿Qué criterios estás usando para comparar?', '¿Cuál de todos pesa más para ti?', '¿Te ayudo a comparar las 2-3 diferencias que importan?'], patrones: [/comparando|otras opciones|ofertas|ver precios|estoy mirando|estoy evaluando|ver opciones|tengo varias/] },
  // R7 Inercia
  { root: 'R7', id: 'r7-cambio', nombre: 'Inercia / pereza de cambiar', creencia: '"Así funciona bien, cambiar es arriesgado"', insight: 'No es una objeción de valor: es fricción. El miedo real es el esfuerzo del cambio, no el producto.', ruta: 'Primer paso mínimo (piloto de 1 caso) + tú cargas la transición', preguntas: ['¿Qué haría que el cambio te tomara menos esfuerzo?', '¿Cómo probarías solo una parte sin desarmar lo actual?', '¿Qué parte exactamente te pesa de migrar?'], patrones: [/asi siempre|siempre hemos|si funciona|cambiar.*riesgo|papeleta|migrar|capacitar|empleados|perdida de tiempo.*cambiar|conozco|me quedo con lo mio|no quiero complicarme/] },
  { root: 'R7', id: 'r7-costo-igual', nombre: 'Conformismo con costo oculto', creencia: '"No le veo la ventaja al cambio"', insight: 'Lo que ya funciona también cuesta: tiempo, retrabajo y oportunidades. Hay que ponerle número al quedarse igual.', ruta: 'Costo de seguir igual con números + piloto medible', preguntas: ['¿Cuánto te cuesta al año seguir como estás?', '¿Qué haces hoy que no tendrías que hacer?', '¿Qué medirías en una prueba de dos semanas?'], patrones: [/no le veo la ventaja|lo mio no me queja|d[oó]nde estamos|mejor lo conocido|ya estoy bien asi|no necesito mejorar/] },
  // R8 Mala experiencia
  { root: 'R8', id: 'r8-dano', nombre: 'Mala experiencia previa', creencia: '"Esta vez también me van a fallar"', insight: 'La herida pide ser nombrada antes que cualquier oferta: valida el daño, muestra qué cambió y ofrece prueba pequeña reversible.', ruta: 'Validar/disculpar sin excusas + qué cambió verificable + prueba reversible y referencia real', preguntas: ['¿Qué fue lo que más te dolió de esa vez?', '¿Qué tendría que ser distinto esta vez para confiar?', '¿Cómo lo comprobarías con el menor riesgo?'], patrones: [/me fallaron|me estafaron|me cargaron|prometieron|no cumplieron|el ultimo|mala experiencia|me fue mal|postventa|nunca respondieron|me cobraron de mas|me hizo perder|me trato mal/] },
];

export const PRODUCT_CATS: CloserProductCat[] = [
  { nombre: 'Alimentos y bebidas', dolor: 'sabor y confianza del sello', unidad: 'costo por porción/día', patrones: [/restaurante|bar|comida|bebida|cafe|licor|menu|plato|distribuidor de alimentos|cafeteria|helado/] },
  { nombre: 'Ropa y moda', dolor: 'quedar bien y exclusividad', unidad: 'costo por puesta', patrones: [/ropa|moda|zapat|calzado|boutique|tienda de ropa|prendas|polera|camisa|jeans/] },
  { nombre: 'Tecnología/software', dolor: 'productividad y no quedarse atrás', unidad: 'costo por usuario/mes', patrones: [/software|saas|crm|app|erp|plataforma|sistema|licencia|inventario|tecnolog|digital|automatiz|ia\b|inteligencia artificial/] },
  { nombre: 'Auto/moto', dolor: 'seguridad y costo de mantener', unidad: 'costo por km / por año de uso', patrones: [/auto|coche|carro|vehiculo|moto|camioneta|camion|concesionario|repuesto/] },
  { nombre: 'Vivienda / inmobiliario', dolor: 'estabilidad familiar', unidad: 'costo por m² / arriendo evitado', patrones: [/casa|departamento|vivienda|inmueble|arriendo|hipoteca|terreno|propiedad|metros cuadrados|m2/] },
  { nombre: 'Hogar y muebles', dolor: 'comodidad diaria', unidad: 'costo por año de uso', patrones: [/mueble|sofá|sofa|cama|colchon|parrilla|electrodomest|herramienta|decoracion|hogar/] },
  { nombre: 'Seguros', dolor: 'tranquilidad y miedo al siniestro', unidad: 'prima mensual vs riesgo', patrones: [/seguro|poliza|cobertura|isapre|eps|prevision|reembolso|siniestro/] },
  { nombre: 'Banca / financiero', dolor: 'acceso e historial', unidad: 'costo del dinero (tasa)', patrones: [/credito|prestamo|banco|tarjeta|hipotecario|inversion|financier|tasa|credito de consumo/] },
  { nombre: 'Educación / capacitación', dolor: 'futuro profesional', unidad: 'costo por hora de aprendizaje', patrones: [/curso|capacitacion|programa|taller|diplomado|carrera|academia|mentoria|coaching|bootcamp/] },
  { nombre: 'Salud y bienestar', dolor: 'energía y vejez digna', unidad: 'costo por semana de bienestar', patrones: [/salud|gimnasio|gym|nutricion|terapia|clinica|dental|medic|suplemento|kinesiolog|psicolog/] },
  { nombre: 'Viajes', dolor: 'descanso y experiencias', unidad: 'costo por día de descanso', patrones: [/viaje|tour|hotel|vuelo|paquete turistico|resort|crucero|agencia de viajes/] },
  { nombre: 'Insumos industriales', dolor: 'continuidad de producción', unidad: 'costo por unidad producida', patrones: [/insumo|materia prima|industrial|maquinaria|produccion|fabricacion|planta|fabrica|repuesto industrial/] },
  { nombre: 'Servicios profesionales', dolor: 'dormir tranquilo', unidad: 'costo por caso/mes', patrones: [/abogado|contador|asesoria|agencia|consultoria|servicio profesional|marketing|diseño|diseno|legal|tributari/] },
  { nombre: 'Energía / telecom', dolor: 'continuidad del servicio', unidad: 'costo por kWh/minuto', patrones: [/energia|electricidad|solar|internet|telefonia|plan movil|telecom|fibra|gas/] },
  { nombre: 'Inversión / franquicia', dolor: 'libertad financiera', unidad: 'retorno por peso invertido', patrones: [/franquicia|inversion|negocio|emprender|rentabilidad|socio capitalista|retorno/] },
];

export const CONTEXTS: CloserContext[] = [
  { nombre: 'Llamada fría', ritmo: '30-90 segundos, fricción alta', regla: 'Gana el derecho a seguir: 1 pregunta antes de 1 frase de valor.', patrones: [/llamada fria|no me conoce|te llamo por|llamada en frio|prospeccion/] },
  { nombre: 'Llamada agendada', ritmo: '5-15 minutos, fricción media', regla: 'Ancla en el motivo original por el que aceptó la cita.', patrones: [/agendada|reunion|zoom|videollamada|demo|me dijo que le interesaba/] },
  { nombre: 'Referido', ritmo: '5-15 minutos, fricción baja', regla: 'Abre con el nombre del referidor en la primera frase.', patrones: [/referid|me recomendo|me paso el dato|me hablaron de/] },
  { nombre: 'Mostrador / tienda', ritmo: '2-10 minutos, fricción media', regla: 'Haz probar/tocar el producto antes de responder la objeción.', patrones: [/mostrador|tienda|local|en la tienda|cliente en el local/] },
  { nombre: 'WhatsApp / chat', ritmo: 'asíncrono, fricción alta', regla: 'Pregunta corta que invite a responder; nada de audios largos.', patrones: [/whatsapp|wsp|chat|mensaje|escribio|escribió|por texto/] },
  { nombre: 'Videollamada / demo', ritmo: '15-30 minutos, fricción media', regla: 'Muestra, no cuentes: pantalla compartida mata la duda.', patrones: [/videollamada|demo|pantalla|zoom|meet|teams/] },
  { nombre: 'Seguimiento post-propuesta', ritmo: '3-10 minutos, fricción alta', regla: 'Llega con valor nuevo (caso, dato), no con "¿ya lo viste?".', patrones: [/seguimiento|le envie la propuesta|ya le mande|le pase la cotizacion|presupuesto enviado/] },
  { nombre: 'Cierre / firma', ritmo: '5-15 minutos, fricción alta', regla: 'Haz la pregunta y calla: quien habla primero, cede.', patrones: [/cierre|firmar|firma|contrato|cerramos|lo dejamos listo/] },
  { nombre: 'Recuperación de perdido', ritmo: '3-10 minutos, fricción muy alta', regla: 'Reconoce el daño antes de ofrecer nada; sin disculpa no hay segunda oportunidad.', patrones: [/se fue con otro|lo perdi|cancelaron|reclamo|no quiso|me dejo de responder/] },
];

export function classifyCloser(query: string): CloserBriefing {
  const n = norm(query);
  const subcases = SUBCASES.map(sc => {
    const score = sc.patrones.reduce((a, p) => a + (p.test(n) ? 1 : 0), 0);
    return { sc, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).map(x => x.sc);

  const roots = [...new Set(subcases.map(s => s.root))];
  const topSubcases = subcases.slice(0, 3);

  const producto = PRODUCT_CATS.map(p => ({ p, score: p.patrones.reduce((a, r) => a + (r.test(n) ? 1 : 0), 0) }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score)[0]?.p;
  const contexto = CONTEXTS.map(c => ({ c, score: c.patrones.reduce((a, r) => a + (r.test(n) ? 1 : 0), 0) }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score)[0]?.c;

  const lines: string[] = [];
  if (topSubcases.length) {
    lines.push('Subcasos detectados (usa el más cercano como brújula, no lo menciones):');
    topSubcases.forEach((s, i) => {
      lines.push(`${i + 1}. [${s.root}] ${s.nombre} — Creencia a romper: ${s.creencia}. Insight: ${s.insight}. Ruta recomendada: ${s.ruta}.`);
      lines.push(`   Preguntas semilla: ${s.preguntas.join(' / ')}`);
    });
  } else {
    lines.push('Sin subcaso exacto: identifica la raíz real por el contexto y aplica el método.');
  }
  if (producto) {
    lines.push(`Categoría de producto probable: ${producto.nombre} — dolor local: ${producto.dolor}; unidad de uso para desglosar el precio: ${producto.unidad}.`);
  }
  if (contexto) {
    lines.push(`Contexto de venta probable: ${contexto.nombre} (${contexto.ritmo}). Regla de oro: ${contexto.regla}`);
  }

  return { roots, subcases: topSubcases, producto, contexto, briefing: lines.join('\n') };
}
