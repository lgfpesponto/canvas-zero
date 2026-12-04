import { describe, expect, it } from 'vitest';
import { getValorBaixaMontagem, podeConsertar1Pe } from './montagemValores';

describe('cobrança de montagem', () => {
  it.each([
    ['Botina', 9.5], ['Bota Tradicional', 10.5], ['City', 11.5],
  ])('conserto de um pé de %s custa metade: %s', (modelo, valor) => {
    expect(getValorBaixaMontagem(modelo, false, true)).toBe(valor);
  });
  it('erro montagem continua gratuito mesmo com uma marca antiga de conserto', () => {
    expect(getValorBaixaMontagem('City', true, true)).toBe(0);
  });
  it('montagem normal permanece integral', () => {
    expect(getValorBaixaMontagem('City')).toBe(23);
  });
  it('mantém a quantidade e soma montagem normal, conserto e erro', () => {
    const total = getValorBaixaMontagem('Botina') * 2
      + getValorBaixaMontagem('City', false, true) * 2
      + getValorBaixaMontagem('Bota Tradicional', true) * 3;
    expect(total).toBe(61);
  });
});

describe('retorno como conserto de um pé', () => {
  it.each(['Baixa Montagem', 'Revisão', 'Expedição', 'Baixa Estoque', 'Baixa Site (Despachado)', 'Entregue', 'Conferido', 'Cobrado', 'Pago'])('permite retornar de %s para ambas montagens', atual => {
    expect(podeConsertar1Pe(atual, 'Montagem')).toBe(true);
    expect(podeConsertar1Pe(atual, 'Montagem Ailton')).toBe(true);
  });
  it('não aplica conserto a um avanço ou troca entre montadores', () => {
    expect(podeConsertar1Pe('Pespontando', 'Montagem')).toBe(false);
    expect(podeConsertar1Pe('Montagem Ailton', 'Montagem')).toBe(false);
    expect(podeConsertar1Pe('Expedição', 'Revisão')).toBe(false);
  });
  it('não aplica montagem a cintos e produtos extras', () => {
    expect(podeConsertar1Pe('Expedição', 'Montagem', 'cinto')).toBe(false);
    expect(podeConsertar1Pe('Expedição', 'Montagem', 'kitfaca')).toBe(false);
  });
});