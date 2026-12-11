import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  isBusinessDay, isHoliday, getHolidaysInMonth, setDiasNaoUteis,
  type DiaNaoUtilRegra,
} from './holidays';
import { getOrderDeadlineInfo, etapaDoPedidoNoDia } from './orderDeadline';

const regra = (r: Partial<DiaNaoUtilRegra>): DiaNaoUtilRegra => ({
  id: r.id || 'r1', tipo: 'nao_util', data_inicio: '2026-03-05', data_fim: '2026-03-05',
  motivo: 'Manutenção', etapas: null, ...r,
});
const dia = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

describe('dias não úteis configuráveis', () => {
  beforeEach(() => setDiasNaoUteis([], false));
  afterEach(() => { vi.useRealTimers(); setDiasNaoUteis([], false); });

  it('dia não útil criado para todos os progressos deixa de ser dia útil', () => {
    expect(isBusinessDay(dia('2026-03-05'))).toBe(true);
    setDiasNaoUteis([regra({})], false);
    expect(isBusinessDay(dia('2026-03-05'))).toBe(false);
    expect(isBusinessDay(dia('2026-03-05'), 'Pesponto 01')).toBe(false);
    expect(isBusinessDay(dia('2026-03-06'))).toBe(true);
  });

  it('período de um mês a outro vale para todos os dias do intervalo', () => {
    setDiasNaoUteis([regra({ data_inicio: '2026-03-30', data_fim: '2026-04-02' })], false);
    expect(isBusinessDay(dia('2026-03-30'))).toBe(false);
    expect(isBusinessDay(dia('2026-04-01'))).toBe(false);
    expect(isBusinessDay(dia('2026-04-02'))).toBe(false);
    expect(isBusinessDay(dia('2026-04-06'))).toBe(true);
  });

  it('feriado removido volta a ser dia útil e some da lista de feriados', () => {
    // Tiradentes 2026 cai em uma terça.
    expect(isBusinessDay(dia('2026-04-21'))).toBe(false);
    setDiasNaoUteis([regra({ tipo: 'feriado_removido', data_inicio: '2026-04-21', data_fim: '2026-04-21', motivo: 'Tiradentes' })], false);
    expect(isHoliday(dia('2026-04-21'))).toBe(false);
    expect(isBusinessDay(dia('2026-04-21'))).toBe(true);
    expect(getHolidaysInMonth(2026, 4).some(h => h.iso === '2026-04-21')).toBe(false);
    expect(getHolidaysInMonth(2026, 4, true).find(h => h.iso === '2026-04-21')?.removido).toBe(true);
  });

  it('dia não útil só de alguns progressos para o prazo apenas de quem está neles', () => {
    setDiasNaoUteis([regra({ etapas: ['Em aberto', 'Corte'] })], false);
    expect(isBusinessDay(dia('2026-03-05'), 'Corte')).toBe(false);
    expect(isBusinessDay(dia('2026-03-05'), 'Em aberto')).toBe(false);
    expect(isBusinessDay(dia('2026-03-05'), 'Pesponto 01')).toBe(true);
  });

  it('nome personalizado não muda quais progressos descontam o dia', () => {
    setDiasNaoUteis([regra({ nome_aviso: 'Recesso', etapas: ['Corte'] })], false);
    expect(isBusinessDay(dia('2026-03-05'), 'Corte')).toBe(false);
    expect(isBusinessDay(dia('2026-03-05'), 'Pesponto 01')).toBe(true);
  });

  it('nome vazio mantém o desconto somente nos progressos selecionados', () => {
    setDiasNaoUteis([regra({ nome_aviso: '', etapas: ['Corte'] })], false);
    expect(isBusinessDay(dia('2026-03-05'), 'Corte')).toBe(false);
    expect(isBusinessDay(dia('2026-03-05'), 'Pesponto 01')).toBe(true);
  });

  it('progresso do pedido em um dia passado vem do histórico', () => {
    const order = {
      status: 'Pesponto 01',
      historico: [
        { data: '2026-03-02', local: 'Corte' },
        { data: '2026-03-06', local: 'Pesponto 01' },
      ],
    };
    expect(etapaDoPedidoNoDia(order, dia('2026-03-05'), '2026-03-09')).toBe('Corte');
    expect(etapaDoPedidoNoDia(order, dia('2026-03-06'), '2026-03-09')).toBe('Pesponto 01');
    expect(etapaDoPedidoNoDia(order, dia('2026-03-12'), '2026-03-09')).toBe('Pesponto 01');
  });

  describe('prazo do pedido', () => {
    // Pedido de 5 dias úteis criado seg 02/03/2026 05:00 → vence seg 09/03 05:00.
    const base = { tipoExtra: null, dataCriacao: '2026-03-02', horaCriacao: '05:00', vendedor: 'Fulana', leadTimeSnapshot: 5 };
    const emCorte = { ...base, status: 'Corte', historico: [{ data: '2026-03-02', local: 'Corte' }] };
    const emPesponto = { ...base, status: 'Pesponto 01', historico: [{ data: '2026-03-02', local: 'Pesponto 01' }] };
    const passouPeloCorte = {
      ...base, status: 'Pesponto 01',
      historico: [{ data: '2026-03-02', local: 'Corte' }, { data: '2026-03-06', local: 'Pesponto 01' }],
    };

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-03-09T15:00:00Z')); // seg 09/03 12:00 em Brasília
    });

    it('sem dia não útil, o pedido está atrasado', () => {
      expect(getOrderDeadlineInfo(emCorte).isOverdue).toBe(true);
    });

    it('dia não útil para todos não é descontado do prazo', () => {
      setDiasNaoUteis([regra({})], false);
      expect(getOrderDeadlineInfo(emCorte).isOverdue).toBe(false);
      expect(getOrderDeadlineInfo(emPesponto).isOverdue).toBe(false);
    });

    it('dia não útil só do Corte: quem estava no Corte ganha o dia, quem estava no Pesponto não', () => {
      setDiasNaoUteis([regra({ etapas: ['Corte'] })], false);
      expect(getOrderDeadlineInfo(emCorte).isOverdue).toBe(false);
      expect(getOrderDeadlineInfo(passouPeloCorte).isOverdue).toBe(false);
      expect(getOrderDeadlineInfo(emPesponto).isOverdue).toBe(true);
    });
  });
});
