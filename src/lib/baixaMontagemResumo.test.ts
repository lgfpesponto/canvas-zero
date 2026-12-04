import { describe, expect, it, vi } from 'vitest';
vi.mock('@/contexts/AuthContext', () => ({ orderBarcodeValue: () => 'X' }));
import { agruparBaixaMontagem } from './pdfGenerators';
const it0 = (numero: string, modelo: string, valorUnit: number, extra: any = {}) => ({ numero, modelo, valorUnit, quantidade: 1, dataBaixa: '', erroMontagem: false, ...extra });
describe('relatório resumido montagem', () => {
  it('agrupa modelos de mesmo preço e soma valor × quantidade', () => {
    const g = agruparBaixaMontagem([it0('1', 'City', 23), it0('2', 'Bota Over', 23, { quantidade: 2 }), it0('3', 'Botina', 19)]);
    expect(g[0]).toMatchObject({ qtd: 3, pedidos: ['1', '2'], modelos: ['City', 'Bota Over'], total: 69 });
    expect(g[1]).toMatchObject({ qtd: 1, total: 19 });
  });
  it('erro não cobra e fica separado', () => {
    const g = agruparBaixaMontagem([it0('1', 'City', 23, { erroMontagem: true })]);
    expect(g[0]).toMatchObject({ total: 0, label: 'ERRO (não cobra)' });
  });
});
