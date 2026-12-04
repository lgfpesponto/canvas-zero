import { describe, expect, it } from 'vitest';
import { last12MonthsRange, resolveSalesChartMode } from './salesChartPeriod';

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
});
