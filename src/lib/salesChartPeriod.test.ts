import { describe, expect, it } from 'vitest';
import { last12MonthsRange, resolveSalesChartMode, DEFAULT_CHART_PRODUCTS, defaultChartVendedores, formatSalesChartRows } from './salesChartPeriod';

describe('gráfico de vendas por período', () => {
  it('padrão mostra os últimos 12 meses inteiros', () => {
    expect(last12MonthsRange(new Date(2026, 11, 4))).toEqual({ start: '2026-01-01', end: '2026-12-04' });
  });
  it('um mês mostra dia e semana', () => {
    expect(resolveSalesChartMode('2026-11-01', '2026-11-30')).toBe('dia_semana');
    expect(resolveSalesChartMode('2026-11-15', '2026-12-10')).toBe('dia_semana');
  });
  it('mais de um mês mostra resumo mensal', () => {
    expect(resolveSalesChartMode('2026-10-01', '2026-11-30')).toBe('mes');
    expect(resolveSalesChartMode('2026-01-01', '2026-12-31')).toBe('mes');
  });
  it('mais de um ano mostra resumo anual', () => {
    expect(resolveSalesChartMode('2025-01-01', '2026-01-31')).toBe('ano');
  });
  it('pré-marca bota e bota pronta entrega no filtro de produtos', () => {
    expect(DEFAULT_CHART_PRODUCTS).toEqual(['bota', 'bota_pronta_entrega']);
  });
  it('pré-marca todos os vendedores exceto estoque', () => {
    expect(defaultChartVendedores(['Estoque', 'Mari', 'Stefany', ''])).toEqual(['Mari', 'Stefany']);
  });
});

 describe('séries do gráfico do vendedor', () => {
  it('soma as vendas de cada semana e mantém os valores diários separados', () => {
    const rows = Array.from({ length: 9 }, (_, i) => ({ bucket_date: `2026-12-${String(i + 1).padStart(2, '0')}`, series: 'dia', vendas: i + 1 }));
    const chart = formatSalesChartRows([...rows, { bucket_date: '2026-12-01', series: 'semana', vendas: 999 }], 'dia_semana');
    expect(chart).toHaveLength(9);
    expect(chart[0]).toEqual({ name: '01/12', dia: 1, semana: 28, semanaLabel: '1 (01/12–07/12)' });
    expect(chart[7]).toEqual({ name: '08/12', dia: 8, semana: 17, semanaLabel: '2 (08/12–09/12)' });
  });
  it('preserva meses sem vendas e formata anos', () => {
    expect(formatSalesChartRows([{ bucket_date: '2026-01-01', series: 'mes', vendas: 0 }], 'mes')).toEqual([{ name: 'Jan/26', vendas: 0 }]);
    expect(formatSalesChartRows([{ bucket_date: '2025-01-01', series: 'ano', vendas: '12' }], 'ano')).toEqual([{ name: '2025', vendas: 12 }]);
  });
});
