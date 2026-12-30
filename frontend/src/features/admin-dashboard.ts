import { supaClient } from '../api/supa-client.js';
import { store } from '../lib/store.js';
import { loadAdminData, getAdminData } from './admin-data.js';
import { adminInitials } from '../lib/utils.js';
import { renderDashboardStats } from '../components/StatCards.js';
import { renderWeeklyCalendarGrid, renderAdminWeeklyCalendarGrid } from '../components/WeeklyCalendarGrid.js';
import {
  buildDateRange, toDateStr, daysInRange, buildDataMap,
  getWeeklyRankingData, generateSimulatedData, exportXLSX, exportRanking, formatExportDate,
} from '../lib/dashboard-utils.js';

const adminCalState: any = {
  view: 'week', mode: 'all', offsetWeeks: 0, seller: 'all', simulated: false, data: [],
  customStart: null as string | null, customEnd: null as string | null
};

let latestAdminRankingData: any[] = [];

export async function initAdminWeeklyDashboard(navToken?: number) {
  document.getElementById('downloadBtn')?.setAttribute('hidden', '');
  const router = (window as any).__router;
  const isCurrent = () => !navToken || !router || router.isCurrentNav(navToken);
  const currentProfile = store.currentProfile;
  const isSuperAdmin = currentProfile && currentProfile.role === 'super_admin';
  const superAdminFilterEl = document.getElementById('superAdminCompanyFilter') as HTMLSelectElement;
  let overrideCompanyId: string | undefined = undefined;

  if (isSuperAdmin && superAdminFilterEl) {
    superAdminFilterEl.classList.remove('hidden');
    if (superAdminFilterEl.options.length <= 1) {
      const companies = await supaClient.getAllCompanies();
      if (!isCurrent()) {return;}
      companies.forEach((c: any) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        superAdminFilterEl.appendChild(opt);
      });
    }
    if (superAdminFilterEl.value !== 'all') {
      overrideCompanyId = superAdminFilterEl.value;
    }
  }

  await loadAdminData(overrideCompanyId);
  if (!isCurrent()) {return;}

  const { start, end } = buildDateRange(adminCalState.view, adminCalState.offsetWeeks);
  const days = daysInRange(start, end);
  const startStr = toDateStr(start);
  const endStr = toDateStr(end);

  let dataMap: Record<string, any>;
  if (adminCalState.simulated) { dataMap = generateSimulatedData(days); }
  else {
    try {
      const metrics = overrideCompanyId
        ? await supaClient.getCompanyDailyMetrics(overrideCompanyId, 5000)
        : await supaClient.getDailyMetricsRange(null, 5000); // this gets fallback metrics
      if (!isCurrent()) {return;}
      let filtered = metrics.filter((m: any) => m.day >= startStr && m.day <= endStr);
      if (adminCalState.seller !== 'all') { filtered = filtered.filter((m: any) => m.user_id === adminCalState.seller); }
      dataMap = buildDataMap(filtered);
    } catch {
      dataMap = generateSimulatedData(days);
    }
  }

  const sellerFilterEl = document.getElementById('sellerFilter') as HTMLSelectElement;
  if (sellerFilterEl && getAdminData().sellers.length > 0) {
    // Always reset seller filter options when switching companies
    sellerFilterEl.innerHTML = '<option value="all">Todos los vendedores</option>';
    getAdminData().sellers.forEach((s: any) => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.name;
      sellerFilterEl.appendChild(opt);
    });
    // Keep previous selection if valid
    if (getAdminData().sellers.find((s: any) => s.id === adminCalState.seller)) {
      sellerFilterEl.value = adminCalState.seller;
    } else {
      adminCalState.seller = 'all';
    }
  }

  let sellerDataMaps: any[];
  if (adminCalState.simulated) {
    const DEMO_SELLERS = getAdminData().sellers.length > 0
      ? getAdminData().sellers
      : [
        { id: 'demo1', name: 'Yoshira', lv: 'elite', pts: { w: 1200, d: 80, m: 4000 }, tr: { w: 120, d: 0, m: 600 }, cl: { w: 30, d: 0, m: 120 }, quiz: 75, streak: 4 },
        { id: 'demo2', name: 'Carmen', lv: 'agente', pts: { w: 900, d: 60, m: 3200 }, tr: { w: 90, d: 0, m: 400 }, cl: { w: 25, d: 0, m: 80 }, quiz: 65, streak: 3 },
        { id: 'demo3', name: 'Mary', lv: 'agente', pts: { w: 750, d: 40, m: 2800 }, tr: { w: 75, d: 0, m: 340 }, cl: { w: 20, d: 0, m: 70 }, quiz: 60, streak: 2 },
        { id: 'demo4', name: 'Emilio', lv: 'novato', pts: { w: 450, d: 30, m: 1800 }, tr: { w: 45, d: 0, m: 220 }, cl: { w: 10, d: 0, m: 50 }, quiz: 40, streak: 1 },
        { id: 'demo5', name: 'Jessica', lv: 'novato', pts: { w: 300, d: 10, m: 1200 }, tr: { w: 30, d: 0, m: 160 }, cl: { w: 5, d: 0, m: 30 }, quiz: 35, streak: 0 },
        { id: 'demo6', name: 'Santiago', lv: 'agente', pts: { w: 820, d: 55, m: 3000 }, tr: { w: 80, d: 0, m: 360 }, cl: { w: 22, d: 0, m: 90 }, quiz: 68, streak: 5 },
      ];
    const sellersToShow = adminCalState.seller === 'all' ? DEMO_SELLERS : DEMO_SELLERS.filter((s: any) => s.id === adminCalState.seller);
    sellerDataMaps = sellersToShow.map((seller: any) => ({ seller, dataMap: generateSimulatedData(days) }));
  } else {
    try {
      const allMetrics = await supaClient.getDailyMetricsRange(null, 5000);
      const rangeMetrics = allMetrics.filter((m: any) => m.day >= startStr && m.day <= endStr);
      const sellersToShow = adminCalState.seller === 'all' ? getAdminData().sellers : getAdminData().sellers.filter((s: any) => s.id === adminCalState.seller);
      sellerDataMaps = sellersToShow.map((seller: any) => {
        const sellerMetrics = rangeMetrics.filter((m: any) => m.user_id === seller.id);
        return { seller, dataMap: buildDataMap(sellerMetrics) };
      });
      if (sellerDataMaps.length === 0) { sellerDataMaps = [{ seller: { name: 'Equipo' }, dataMap }]; }
    } catch {
      sellerDataMaps = [{ seller: { name: 'Equipo' }, dataMap }];
    }
  }

  if (sellerDataMaps && sellerDataMaps.length > 0) {
    renderAdminWeeklyCalendarGrid('adminWeeklyCalendar', days, sellerDataMaps, adminCalState.mode, 'adminWeeklyAverage');
  } else {
    renderWeeklyCalendarGrid('adminWeeklyCalendar', days, dataMap, adminCalState.mode, 'adminWeeklyAverage', 'Equipo', 'EQ');
  }

  dataMap = {};
  days.forEach(day => {
    const ds = toDateStr(day);
    dataMap[ds] = { training_minutes: 0, closer_count: 0, quiz_answers: 0 };
  });
  if (sellerDataMaps && sellerDataMaps.length > 0) {
    sellerDataMaps.forEach((sdm: any) => {
      Object.keys(sdm.dataMap).forEach(ds => {
        if (!dataMap[ds]) { dataMap[ds] = { training_minutes: 0, closer_count: 0, quiz_answers: 0 }; }
        dataMap[ds].training_minutes += sdm.dataMap[ds].training_minutes || 0;
        dataMap[ds].closer_count += sdm.dataMap[ds].closer_count || 0;
        dataMap[ds].quiz_answers += sdm.dataMap[ds].quiz_answers || 0;
      });
    });
  }

  const numSellers = (sellerDataMaps && sellerDataMaps.length > 0) ? sellerDataMaps.length : 1;
  renderDashboardStats('adminStats', dataMap, days, adminCalState.mode, numSellers);

  const adminRankEl = document.getElementById('adminRanking');
  if (adminRankEl && getAdminData().sellers.length > 0) {
    let rankingData: any[];
    if (adminCalState.simulated) {
      rankingData = getAdminData().sellers.map((s: any) => {
        const totalMinutes = Math.floor(100 + Math.random() * 500);
        const labels = ["LUN", "MAR", "MIE", "JUE", "VIE"];
        const missedTrainingDays = labels.filter(() => Math.random() > 0.6);
        return { ...s, totalMinutes, missedTrainingDays };
      }).sort((a: any, b: any) => b.totalMinutes - a.totalMinutes);
    } else {
      const rangeMetrics = getAdminData().dailyMetrics.filter((m: any) => m.day >= startStr && m.day <= endStr);
      rankingData = getWeeklyRankingData(days, rangeMetrics);
    }
    latestAdminRankingData = rankingData;
    adminRankEl.innerHTML = `
      <div class="rank-head">
        <span></span>
        <span>Nombre</span>
        <span>Minutos totales</span>
        <span>Faltas</span>
      </div>
    ` + rankingData.slice(0, 10).map((s: any, index: number) => {
      const initials = adminInitials(s.name);
      return `
        <div class="rank-row">
          <span class="rank-number">${index + 1}</span>
          <div class="seller">
            <span class="mini-avatar">${initials}</span>
            <span>${s.name}</span>
          </div>
          <span class="ranking-value">${s.totalMinutes} min</span>
          <span class="ranking-miss">
            <strong>${s.missedTrainingDays.length} ${s.missedTrainingDays.length === 1 ? 'día' : 'días'}</strong>
            ${s.missedTrainingDays.length ? s.missedTrainingDays.join(", ") : "Sin faltas"}
          </span>
        </div>`;
    }).join("");
  }

  document.getElementById('downloadBtn')?.classList.remove('hidden');
}

export function bindAdminDashboardEvents() {
  // ADMIN calendar control event listeners
  document.querySelectorAll('[data-admin-activity-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      adminCalState.mode = (btn as HTMLElement).dataset.adminActivityMode;
      document.querySelectorAll('[data-admin-activity-mode]').forEach(b => {
        b.classList.remove('active', 'bg-primary', 'text-black');
        b.classList.add('text-gray-300');
      });
      btn.classList.add('active', 'bg-primary', 'text-black');
      btn.classList.remove('text-gray-300');
      initAdminWeeklyDashboard();
    });
  });

  document.querySelectorAll('[data-admin-calendar-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      adminCalState.view = (btn as HTMLElement).dataset.adminCalendarView;
      adminCalState.offsetWeeks = 0;
      document.querySelectorAll('[data-admin-calendar-view], #adminTodayWeek').forEach(b => {
        if (!b) { return; }
        b.classList.remove('active', 'border-primary/20', 'bg-primary/10', 'text-primary');
        b.classList.add('border-white/5', 'bg-secondary/20', 'text-gray-400', 'hover:text-white');
        const span = b.querySelector('span');
        if (span) { span.classList.remove('text-primary/70'); span.classList.add('text-gray-500'); }
      });
      btn.classList.add('active', 'border-primary/20', 'bg-primary/10', 'text-primary');
      btn.classList.remove('border-white/5', 'bg-secondary/20', 'text-gray-400', 'hover:text-white');
      const span = btn.querySelector('span');
      if (span) { span.classList.add('text-primary/70'); span.classList.remove('text-gray-500'); }
      initAdminWeeklyDashboard();
    });
  });

  document.getElementById('adminPrevRange')?.addEventListener('click', () => { adminCalState.offsetWeeks--; initAdminWeeklyDashboard(); });
  document.getElementById('adminNextRange')?.addEventListener('click', () => { adminCalState.offsetWeeks++; initAdminWeeklyDashboard(); });
  document.getElementById('adminTodayWeek')?.addEventListener('click', (e) => {
    adminCalState.offsetWeeks = 0;
    adminCalState.customStart = null;
    adminCalState.customEnd = null;
    if (document.getElementById('adminRangeStartInput')) { (document.getElementById('adminRangeStartInput') as HTMLInputElement).value = ''; }
    if (document.getElementById('adminRangeEndInput')) { (document.getElementById('adminRangeEndInput') as HTMLInputElement).value = ''; }
    document.querySelectorAll('[data-admin-calendar-view]').forEach(b => {
      b.classList.remove('active', 'border-primary/20', 'bg-primary/10', 'text-primary');
      b.classList.add('border-white/5', 'bg-secondary/20', 'text-gray-400', 'hover:text-white');
      const span = b.querySelector('span');
      if (span) { span.classList.remove('text-primary/70'); span.classList.add('text-gray-500'); }
    });
    const btn = e.currentTarget as HTMLElement;
    btn.classList.add('active', 'border-primary/20', 'bg-primary/10', 'text-primary');
    btn.classList.remove('border-white/5', 'bg-secondary/20', 'text-gray-400', 'hover:text-white');
    const span = btn.querySelector('span');
    if (span) { span.classList.add('text-primary/70'); span.classList.remove('text-gray-500'); }
    adminCalState.view = 'week'; // ponytail: semana completa con hoy resaltado
    initAdminWeeklyDashboard();
  });

  document.getElementById('sellerFilter')?.addEventListener('change', (e) => { adminCalState.seller = (e.target as HTMLSelectElement).value; initAdminWeeklyDashboard(); });
  document.getElementById('superAdminCompanyFilter')?.addEventListener('change', () => {
    // Reset seller filter when switching company to prevent orphaned selections
    adminCalState.seller = 'all';
    initAdminWeeklyDashboard();
  });
  document.getElementById('adminRangeStartInput')?.addEventListener('change', (e) => { adminCalState.customStart = (e.target as HTMLInputElement).value; initAdminWeeklyDashboard(); });
  document.getElementById('adminRangeEndInput')?.addEventListener('change', (e) => { adminCalState.customEnd = (e.target as HTMLInputElement).value; initAdminWeeklyDashboard(); });

  document.getElementById('adminViewAllBtn')?.addEventListener('click', () => {
    const rankEl = document.getElementById('adminRanking');
    if (rankEl) { rankEl.style.maxHeight = rankEl.style.maxHeight ? '' : 'none'; }
  });

  document.getElementById('adminReportDropdownBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('adminReportDropdownMenu')?.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    const adminDropdown = document.getElementById('adminReportDropdownMenu');
    const adminBtn = document.getElementById('adminReportDropdownBtn');
    if (adminDropdown && adminBtn && !adminBtn.contains(e.target as Node) && !adminDropdown.contains(e.target as Node)) { adminDropdown.classList.add('hidden'); }
  });

  document.getElementById('adminDownloadRankingBtn')?.addEventListener('click', () => {
    exportRanking(latestAdminRankingData, `ranking_equipo_${toDateStr(new Date())}.xlsx`);
  });

  document.getElementById('downloadBtn')?.addEventListener('click', async () => {
    const { start, end } = buildDateRange(adminCalState.view, adminCalState.offsetWeeks);
    const days = daysInRange(start, end);
    const startStr = toDateStr(start);
    const endStr = toDateStr(end);

    let dataMap: Record<string, any>;
    let sellerDataMaps: any[];

    if (adminCalState.simulated) {
      dataMap = generateSimulatedData(days);
      const DEMO_SELLERS_LIST = getAdminData().sellers.length > 0
        ? getAdminData().sellers
        : [
          { id: 'demo1', name: 'Yoshira' },
          { id: 'demo2', name: 'Carmen' },
          { id: 'demo3', name: 'Mary' },
          { id: 'demo4', name: 'Emilio' },
          { id: 'demo5', name: 'Jessica' },
          { id: 'demo6', name: 'Santiago' }
        ];
      const sellersToShow = adminCalState.seller === 'all'
        ? DEMO_SELLERS_LIST
        : DEMO_SELLERS_LIST.filter((s: any) => s.id === adminCalState.seller);
      sellerDataMaps = sellersToShow.map((seller: any) => ({
        seller,
        dataMap: generateSimulatedData(days)
      }));
    } else {
      try {
        const allMetrics = await supaClient.getDailyMetricsRange(null, 5000);
        let filtered = allMetrics.filter((m: any) => m.day >= startStr && m.day <= endStr);
        if (adminCalState.seller !== 'all') {
          filtered = filtered.filter((m: any) => m.user_id === adminCalState.seller);
        }
        dataMap = buildDataMap(filtered);

        const sellersToShow = adminCalState.seller === 'all'
          ? getAdminData().sellers
          : getAdminData().sellers.filter((s: any) => s.id === adminCalState.seller);

        sellerDataMaps = sellersToShow.map((seller: any) => {
          const sellerMetrics = allMetrics.filter((m: any) => m.user_id === seller.id && m.day >= startStr && m.day <= endStr);
          return { seller, dataMap: buildDataMap(sellerMetrics) };
        });
      } catch {
        dataMap = generateSimulatedData(days);
        sellerDataMaps = [{ seller: { name: 'Equipo' }, dataMap }];
      }
    }

    const totalMins = Object.values(dataMap).reduce((s: number, e: any) => s + (e.training_minutes || 0), 0);
    const totalCloser = Object.values(dataMap).reduce((s: number, e: any) => s + (e.closer_count || 0), 0);
    const totalQuiz = Object.values(dataMap).reduce((s: number, e: any) => s + (e.quiz_answers || 0), 0);
    const activeDays = Object.values(dataMap).filter((e: any) => (e.training_minutes || 0) + (e.closer_count || 0) > 0).length;
    const weeklyAverageEl = document.getElementById('adminWeeklyAverage');
    const weeklyAverageVal = weeklyAverageEl ? weeklyAverageEl.textContent : '0 min';

    const rows: any[] = [
      ['RESUMEN DE ENTRENAMIENTO - GRAVITY SYMBIOSIS'],
      ['Rango de Fechas', `${toDateStr(start)} a ${toDateStr(end)}`],
      ['Promedio Semanal', weeklyAverageVal],
      [],
      ['Métrica', 'Total Acumulado'],
      ['Entrenamiento', `${totalMins} MIN`],
      ['Consultas Closer', `${totalCloser} QTY`],
      ['Quizz Resueltos', `${totalQuiz} QTY`],
      ['Días Activos', `${activeDays} DÍAS`],
      [],
      [],
      ['DETALLE DIARIO POR ACTIVIDAD'],
      ['Fecha', 'Entrenamiento (min)', 'Consultas Closer', 'Quiz Resueltos', 'Activo']
    ];

    days.forEach(day => {
      const ds = toDateStr(day);
      const entry = dataMap[ds] || {};
      const active = (entry.training_minutes || 0) > 0 || (entry.closer_count || 0) > 0 ? 'SI' : 'NO';
      rows.push([ds, entry.training_minutes || 0, entry.closer_count || 0, entry.quiz_answers || 0, active]);
    });

    rows.push([], [], ['REPORTE DE ENTRENAMIENTO', '', '', '', '', 'TODOS']);
    rows.push(['Periodos:', `Fecha Inicio: ${startStr}`, '', '', '-', `Fecha Fin: ${endStr}`]);
    const numDays = days.length || 1;
    let overallEntM = 0, overallClM = 0, overallQzM = 0;
    sellerDataMaps.forEach((sdm: any) => {
      days.forEach(day => {
        const ds = toDateStr(day);
        const entry = sdm.dataMap[ds] || {};
        overallEntM += entry.training_minutes || 0;
        overallClM += (entry.closer_count || 0) * 0.5;
        overallQzM += (entry.quiz_answers || 0) * 0.5;
      });
    });
    const avgTimeAll = ((overallEntM + overallClM + overallQzM) / numDays).toFixed(2);
    rows.push(['Promedio del Periodo:', '', '', `${avgTimeAll} min`]);
    rows.push([]);

    const headerRow: any[] = ['Vendedor'];
    const subHeaderRow: any[] = [''];
    days.forEach(day => {
      headerRow.push(toDateStr(day), '', '');
      subHeaderRow.push('ENT', 'CL', 'QZ');
    });
    headerRow.push('TOTAL DEL PERIODO', '', '', 'PROMEDIO DEL PERIODO', '', '', 'Dias Activos', '', '', 'tiempo total', 'promedio total', 'dias Activos General');
    subHeaderRow.push('ENT', 'CL', 'QZ', 'ENT', 'CL', 'QZ', 'ENT', 'CL', 'QZ', '', '', '');
    rows.push(headerRow, subHeaderRow);

    const dailyTotals = days.map(() => ({ ent: 0, cl: 0, qz: 0 }));
    let grandTotalEnt = 0, grandTotalCl = 0, grandTotalQz = 0;
    let grandTotalTime = 0;

    sellerDataMaps.forEach((sdm: any) => {
      const row: any[] = [sdm.seller.name];
      let tEnt = 0, tCl = 0, tQz = 0, aEnt = 0, aCl = 0, aQz = 0, aGen = 0;

      days.forEach((day, idx) => {
        const ds = toDateStr(day);
        const entry = sdm.dataMap[ds] || {};
        const ent = entry.training_minutes || 0;
        const cl = (entry.closer_count || 0) * 0.5;
        const qz = (entry.quiz_answers || 0) * 0.5;

        tEnt += ent; tCl += cl; tQz += qz;
        if (ent > 0) { aEnt++; }
        if (cl > 0) { aCl++; }
        if (qz > 0) { aQz++; }
        if (ent > 0 || cl > 0 || qz > 0) { aGen++; }

        dailyTotals[idx].ent += ent; dailyTotals[idx].cl += cl; dailyTotals[idx].qz += qz;
        row.push(ent, cl, qz);
      });

      grandTotalEnt += tEnt; grandTotalCl += tCl; grandTotalQz += tQz;
      const totalTime = tEnt + tCl + tQz;
      grandTotalTime += totalTime;

      row.push(tEnt, tCl, tQz);
      row.push((tEnt / numDays).toFixed(2), (tCl / numDays).toFixed(2), (tQz / numDays).toFixed(2));
      row.push(aEnt, aCl, aQz);
      row.push(totalTime, (totalTime / numDays).toFixed(2), aGen);
      rows.push(row);
    });

    const totalRow: any[] = ['TOTAL del Dia'];
    days.forEach((day, idx) => {
      totalRow.push(dailyTotals[idx].ent, dailyTotals[idx].cl, dailyTotals[idx].qz);
    });
    totalRow.push(grandTotalEnt, grandTotalCl, grandTotalQz, '', '', '', '', '', '', grandTotalTime, (grandTotalTime / numDays).toFixed(2), '');
    rows.push(totalRow);

    const numSellers = sellerDataMaps.length || 1;
    const avgRow: any[] = ['Promedio del Dia'];
    days.forEach((day, idx) => {
      avgRow.push((dailyTotals[idx].ent / numSellers).toFixed(2), (dailyTotals[idx].cl / numSellers).toFixed(2), (dailyTotals[idx].qz / numSellers).toFixed(2));
    });
    rows.push(avgRow);

    rows.push([], [], ['MÉTRICAS GLOBALES']);
    rows.push(['Total Entrenamiento', `${totalMins} MIN`]);
    rows.push(['Total Consultas Closer', `${totalCloser} QTY`]);
    rows.push(['Total Quizz Resueltos', `${totalQuiz} QTY`]);
    rows.push(['Días Activos', `${activeDays} DÍAS`]);
    rows.push(['Fecha de Exportación', formatExportDate(new Date())]);

    exportXLSX(rows, `reporte_equipo_${toDateStr(new Date())}.xlsx`);
  });
}
