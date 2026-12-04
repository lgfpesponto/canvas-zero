export type SalesChartMode = 'dia_semana' | 'mes' | 'ano';

const pad = (n: number) => String(n).padStart(2, '0');
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Produtos pré-marcados no filtro do gráfico de vendas do admin master. */
export const DEFAULT_CHART_PRODUCTS = ['bota', 'bota_pronta_entrega'];

/** Vendedores pré-marcados: todos exceto Estoque (que entra só quando marcado). */
export function defaultChartVendedores(vendedores: string[]): string[] {
  return vendedores.filter(v => v && v !== 'Estoque');
}

/** Últimos 12 meses: do 1º dia de 11 meses atrás até hoje (12 meses no gráfico). */
export function last12MonthsRange(today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  return { start: toIsoDate(start), end: toIsoDate(today) };
}

const monthIndex = (iso: string) => {
  const [y, m] = iso.split('-').map(Number);
  return y * 12 + m - 1;
};

/** Até 1 mês: dia + semana; mais de 1 mês até 12 meses: por mês; mais de 12 meses: por ano. */
export function resolveSalesChartMode(start: string, end: string): SalesChartMode {
  const months = monthIndex(end) - monthIndex(start) + 1;
  const sameOrNextMonthWithinMonth = months === 1 || (months === 2 && Number(end.slice(8, 10)) < Number(start.slice(8, 10)));
  if (sameOrNextMonthWithinMonth) return 'dia_semana';
  return months > 12 ? 'ano' : 'mes';
}
