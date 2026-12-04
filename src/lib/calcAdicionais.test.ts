import { describe, it, expect } from 'vitest';
import { dividirCusto, adicionaisBota } from './calcAdicionais';
import { calcularPrecos } from '@/pages/CalculadoraPage';

describe('calculadora: adicionais depois das tarifas', () => {
  it.each([
    ['desenvBordado', 50],
    ['desenvLaser', 100],
    ['desenvEstampa', 150],
  ])('desenvolvimento %s soma após tarifas, inclusive nos dados salvos', (campo, valor) => {
    for (const ativo of [true, 'true']) {
      expect(dividirCusto([{ tipo: 'bota', custo: 300 + Number(valor), formData: { [campo]: ativo } }]))
        .toEqual({ base: 300, adicional: valor });
    }
    expect(adicionaisBota({ [campo]: 'false' })).toBe(0);
  });
  it.each([['Bordado', 50], ['Laser', 100], ['Estampa', 150]])('desenvolvimento legado %s também é adicional', (tipo, valor) => {
    expect(dividirCusto([{ tipo: 'bota', custo: 300 + Number(valor), formData: { desenvolvimento: tipo } }]))
      .toEqual({ base: 300, adicional: valor });
  });
  it.each(['varejo', 'atacado'] as const)('todos os desenvolvimentos sem tarifas no %s, com acessórios e extras', modo => {
    const { base, adicional } = dividirCusto([
      { tipo: 'bota', custo: 640, formData: { desenvBordado: 'true', desenvLaser: 'true', desenvEstampa: 'true', nomeBordado: 'true' } },
      { tipo: 'extra', custo: 60 },
    ]);
    expect(base).toBe(300);
    expect(adicional).toBe(400);
    const preco = calcularPrecos(base, [{ nome: 'tarifa', tipo: 'percentual', valor: 10, ordem: 1 }], modo, adicional);
    expect(preco.cartao).toBe(730);
    expect(preco.pix).toBe(modo === 'atacado' ? 730 : 657);
  });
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
