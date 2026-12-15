import { describe, expect, it } from 'vitest';
import { desmancharModeloLabel, getDesmancharFicha, imprimeFichaAdesiva } from './desmancharFicha';

describe('ficha do Desmanchar', () => {
  it('usa o tamanho e o modelo que vão montar, não o "-" do pedido', () => {
    const ficha = getDesmancharFicha({
      tipoExtra: 'desmanchar',
      extraDetalhes: { modeloMontar: 'Texana', tamanhoMontar: '35', qualSola: 'De couro' },
    });
    expect(ficha).toEqual({ modelo: 'Texana', tamanho: '35', sola: 'De couro' });
    expect(desmancharModeloLabel(ficha!)).toBe('Desmanchar — Texana');
  });

  it('Desmanchar antigo sem modelo/tamanho não inventa valor', () => {
    const ficha = getDesmancharFicha({ tipoExtra: 'desmanchar', extraDetalhes: {} });
    expect(ficha).toEqual({ modelo: '', tamanho: '', sola: '' });
    expect(desmancharModeloLabel(ficha!)).toBe('Desmanchar');
  });

  it('não se aplica a bota, cinto ou outros extras', () => {
    expect(getDesmancharFicha({ tipoExtra: null })).toBeNull();
    expect(getDesmancharFicha({ tipoExtra: 'cinto' })).toBeNull();
    expect(getDesmancharFicha({ tipoExtra: 'kit_faca', extraDetalhes: { tamanhoMontar: '35' } })).toBeNull();
  });

  it('etiqueta adesiva sai para bota, cinto e Desmanchar; outros extras ficam de fora', () => {
    expect(imprimeFichaAdesiva({ tipoExtra: null })).toBe(true);
    expect(imprimeFichaAdesiva({ tipoExtra: 'cinto' })).toBe(true);
    expect(imprimeFichaAdesiva({ tipoExtra: 'desmanchar' })).toBe(true);
    expect(imprimeFichaAdesiva({ tipoExtra: 'kit_faca' })).toBe(false);
  });
});
