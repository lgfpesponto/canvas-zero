import { describe, it, expect } from 'vitest';
import { dividirCusto, adicionaisBota } from './calcAdicionais';
import { calcularPrecos } from '@/pages/CalculadoraPage';

describe('calculadora: adicionais depois das tarifas', () => {
  it('nome bordado e carimbo saem da base e somam depois', () => {
    expect(adicionaisBota({ nomeBordado: true, carimbo: 'Até 3 Carimbos' })).toBe(60);
    expect(dividirCusto([{ tipo: 'bota', custo: 400, formData: { nomeBordado: true } }])).toEqual({ base: 360, adicional: 40 });
  });
  it('cinto e extra com bota somam depois; sem bota recebem tarifas', () => {
    expect(dividirCusto([{ tipo: 'bota', custo: 300 }, { tipo: 'cinto', custo: 100 }, { tipo: 'extra', custo: 50 }])).toEqual({ base: 300, adicional: 150 });
    expect(dividirCusto([{ tipo: 'cinto', custo: 100 }])).toEqual({ base: 100, adicional: 0 });
  });
  it('cartão = tarifas sobre a base + adicionais; Pix varejo −10% do total', () => {
    const p = calcularPrecos(100, [{ nome: 't', tipo: 'percentual', valor: 10, ordem: 1 }], 'varejo', 40);
    expect(p.cartao).toBe(150);
    expect(p.pix).toBe(135);
  });
});
