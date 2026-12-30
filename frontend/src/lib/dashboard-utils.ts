import { getAdminData } from '../features/admin-data.js';

export function buildDateRange(view: string, offsetWeeks: number): { start: Date; end: Date } {
  const now = new Date();
  let start: Date, end: Date;
  if (view === 'day') {
    const d = new Date(now);
    d.setDate(d.getDate() + offsetWeeks);
    start = end = new Date(d);
  } else if (view === 'week') {
    const startOfWeek = new Date(now);
    const day = now.getDay() || 7;
    startOfWeek.setDate(now.getDate() - day + 1 + offsetWeeks * 7);
    start = startOfWeek;
    end = new Date(startOfWeek);
    end.setDate(startOfWeek.getDate() + 6);
  } else {
    const yr = now.getFullYear();
    const mo = now.getMonth() + offsetWeeks;
    start = new Date(yr, mo, 1);
    end = new Date(yr, mo + 1, 0);
  }
  return { start, end };
}

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function daysInRange(start: Date, end: Date): Date[] {
  const days: Date[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    days.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

export function buildDataMap(metrics: any[]): Record<string, any> {
  const map: Record<string, any> = {};
  metrics.forEach(m => {
    if (!map[m.day]) { map[m.day] = { training_minutes: 0, total_minutes: 0, closer_count: 0, quiz_answers: 0 }; }
    // ponytail: daily_metrics tiene PK (user_id, day) → 1 fila por día
    // Si hay múltiples (admin view), acumular correctamente
    map[m.day].training_minutes += m.training_minutes || 0;
    map[m.day].closer_count += m.closer_count || 0;
    map[m.day].quiz_answers += m.quiz_answers || 0;
    map[m.day].total_minutes += m.total_minutes || 0;
  });
  return map;
}

export function getWeeklyRankingData(days: Date[], rangeMetrics: any[]): any[] {
  const dayStrs = days.map(d => toDateStr(d));
  return getAdminData().sellers.map((seller: any) => {
    const sellerMetrics = rangeMetrics.filter((m: any) => m.user_id === seller.id);
    const dataMap = buildDataMap(sellerMetrics);
    let totalMinutes = 0;
    const missedTrainingDays: string[] = [];

    dayStrs.forEach((dStr: string) => {
      const dayData = dataMap[dStr] || { training_minutes: 0, closer_count: 0, quiz_answers: 0 };
      const training = dayData.training_minutes || 0;
      const closer = dayData.closer_count || 0;
      const quiz = dayData.quiz_answers || 0;
      const mins = training + (closer * 0.5) + (quiz * 0.5);
      totalMinutes += mins;
      if (training === 0) {
        const dateObj = days[dayStrs.indexOf(dStr)];
        const label = ["DOM", "LUN", "MAR", "MIE", "JUE", "VIE", "SAB"][dateObj.getDay()];
        missedTrainingDays.push(label);
      }
    });

    return { ...seller, totalMinutes: Math.round(totalMinutes), missedTrainingDays };
  }).sort((a: any, b: any) => b.totalMinutes - a.totalMinutes);
}

export function generateSimulatedData(days: Date[]): Record<string, any> {
  const map: Record<string, any> = {};
  days.forEach(d => {
    const ds = toDateStr(d);
    if (Math.random() > 0.25) {
      map[ds] = { training_minutes: Math.floor(Math.random() * 90), closer_count: Math.floor(Math.random() * 30), quiz_answers: Math.floor(Math.random() * 20) };
    } else {
      map[ds] = { training_minutes: 0, closer_count: 0, quiz_answers: 0 };
    }
  });
  return map;
}

export function exportXLSX(rows: any[], filename: string) {
  if (typeof (window as any).XLSX === 'undefined') {
    alert("La librería para exportar a Excel no se ha cargado. Por favor, comprueba tu conexión.");
    return;
  }
  const ws = (window as any).XLSX.utils.aoa_to_sheet(rows);
  const wb = (window as any).XLSX.utils.book_new();
  (window as any).XLSX.utils.book_append_sheet(wb, ws, "Reporte");
  (window as any).XLSX.writeFile(wb, filename);
}

export function exportRanking(rankingData: any[], filename: string) {
  if (!rankingData || rankingData.length === 0) { alert("No hay datos de ranking disponibles para exportar."); return; }
  const rows = [['Nombre', 'Tiempo total entrenando', 'Número de faltas', 'Días sin entrenamiento']];
  rankingData.forEach((s: any) => {
    const name = s.name || 'Agente';
    const time = `${s.totalMinutes} min`;
    const misses = s.missedTrainingDays ? s.missedTrainingDays.length : 0;
    const missedDays = s.missedTrainingDays && s.missedTrainingDays.length > 0 ? s.missedTrainingDays.join(', ') : 'Sin faltas';
    rows.push([name, time, misses, missedDays]);
  });
  exportXLSX(rows, filename);
}

export function formatExportDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).slice(-2);
  return `${day}.${month}.${year}`;
}
