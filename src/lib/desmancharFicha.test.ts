import { describe, expect, it } from 'vitest';
import {
  desmancharModeloLabel, desmancharTotal, faltaSolaDesmanchar, getDesmancharFicha, imprimeFichaAdesiva,
  normalizarSolaDesmanchar, opcoesSolaDesmanchar,
} from './desmancharFicha';

describe('ficha do Desmanchar', () => {
  it('usa o tamanho e o modelo que vão montar, não o "-" do pedido', () => {
    const ficha = getDesmancharFicha({
      tipoExtra: 'desmanchar',
      extraDetalhes: { modeloMontar: 'Texana', tamanhoMontar: '35', qualSola: 'De couro' },
    });
    expect(ficha).toMatchObject({ modelo: 'Texana', tamanho: '35', sola: 'De couro', solado: '' });
    expect(desmancharModeloLabel(ficha!)).toBe('Desmanchar — Texana');
  });

  it('Desmanchar antigo sem modelo/tamanho não inventa valor', () => {
    const ficha = getDesmancharFicha({ tipoExtra: 'desmanchar', extraDetalhes: {} });
    expect(ficha).toEqual({ modelo: '', tamanho: '', sola: '', solado: '', formatoBico: '', corSola: '', corVira: '' });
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

describe('preço da sola do Desmanchar (tabela própria, não a da ficha)', () => {
  const total = (soladoMontar: string, corSolaMontar = '', corViraMontar = '') =>
    desmancharTotal({ soladoMontar, corSolaMontar, corViraMontar }) - 65;

  it('couro do Desmanchar é R$ 65; pedido antigo "De couro" mantém os R$ 60 já cobrados', () => {
    expect(total('Couro Reta', 'Madeira')).toBe(65);
    expect(total('Couro Carrapeta', 'Avermelhada')).toBe(65);
    expect(total('Couro Carrapeta com Espaço Espora', 'Pintada de Preto')).toBe(65);
    expect(desmancharTotal({ qualSola: 'De couro' })).toBe(65 + 60);
  });
  it('borracha marrom ou branca = de cor borracha; borracha preta = preta borracha', () => {
    expect(total('Borracha', 'Marrom')).toBe(40);
    expect(total('Borracha', 'Branco')).toBe(40);
    expect(total('Borracha', 'Preto')).toBe(25);
  });
  it('jump 30, infantil 25, PVC 25, rústica 30, borracha city 30, PVC off white 40', () => {
    expect(total('Jump')).toBe(30);
    expect(total('Infantil')).toBe(25);
    expect(total('PVC', 'Marrom')).toBe(25);
    expect(total('PVC', 'Preto')).toBe(25);
    expect(total('Rústica')).toBe(30);
    expect(total('Borracha City', 'Preto')).toBe(30);
    expect(total('PVC', 'Off White')).toBe(40);
  });
  it('vira preta ou rosa aumenta 10; bege e neutra não', () => {
    expect(total('Borracha', 'Preto', 'Preto')).toBe(35);
    expect(total('Borracha', 'Preto', 'Rosa')).toBe(35);
    expect(total('Borracha', 'Preto', 'Bege')).toBe(25);
    expect(total('Couro Reta', 'Madeira', 'Neutra')).toBe(65);
  });
  it('soma base, sola, vira e troca de gáspea; pedido antigo mantém o valor', () => {
    expect(desmancharTotal({ soladoMontar: 'Borracha', corSolaMontar: 'Marrom', corViraMontar: 'Rosa', trocaGaspea: 'Sim' })).toBe(65 + 40 + 10 + 35);
    expect(desmancharTotal({ qualSola: 'De cor borracha', trocaGaspea: 'Sim' })).toBe(65 + 40 + 35);
    expect(desmancharTotal({ qualSola: 'Preta borracha' })).toBe(90);
  });
});

describe('campos de sola do Desmanchar seguem a ficha', () => {
  it('lista os solados do modelo e já marca quando só há uma opção', () => {
    expect(opcoesSolaDesmanchar('Bota Tradicional', '', '').solados).toContain('Jump');
    expect(normalizarSolaDesmanchar('City', {})).toEqual({
      soladoMontar: 'Borracha City', formatoBicoMontar: 'Fino Ponta Redonda', corSolaMontar: 'Preto', corViraMontar: 'Neutra',
    });
  });
  it('trocar o modelo limpa a sola que não existe nele', () => {
    const r = normalizarSolaDesmanchar('Bota Bico Fino Perfilado', { soladoMontar: 'Jump', formatoBicoMontar: 'Quadrado', corViraMontar: 'Rosa' });
    expect(r.soladoMontar).toBe('');
    expect(r.formatoBicoMontar).toBe('');
  });
  it('jump não oferece bico redondo nem cor de sola', () => {
    const o = opcoesSolaDesmanchar('Bota Tradicional', 'Jump', 'Quadrado');
    expect(o.bicos).toEqual(['Quadrado']);
    expect(o.coresSola).toEqual([]);
  });
  it('exige tipo, bico, cor da sola e cor da vira quando existem', () => {
    expect(faltaSolaDesmanchar('Bota Tradicional', {})).toBe('Selecione o tipo de sola');
    expect(faltaSolaDesmanchar('Bota Tradicional', { soladoMontar: 'Borracha' })).toBe('Selecione o formato do bico');
    expect(faltaSolaDesmanchar('Bota Tradicional', { soladoMontar: 'Borracha', formatoBicoMontar: 'Quadrado' })).toBe('Selecione a cor da sola');
    expect(faltaSolaDesmanchar('Bota Tradicional', { soladoMontar: 'Borracha', formatoBicoMontar: 'Quadrado', corSolaMontar: 'Marrom' })).toBe('Selecione a cor da vira');
    expect(faltaSolaDesmanchar('Bota Tradicional', { soladoMontar: 'Borracha', formatoBicoMontar: 'Quadrado', corSolaMontar: 'Marrom', corViraMontar: 'Bege' })).toBeNull();
    expect(faltaSolaDesmanchar('Bota Tradicional', { soladoMontar: 'Rústica', formatoBicoMontar: 'Quadrado' })).toBeNull();
  });
});
