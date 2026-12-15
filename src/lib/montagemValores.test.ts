import { describe, expect, it } from 'vitest';
import { getValorBaixaMontagem, podeConsertar1Pe, precisaEscolherCobrancaMontagem } from './montagemValores';
import { getTamanhosForModelo } from './orderFieldsConfig';
import { isTransitionAllowed } from './statusTransitions';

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

describe('escolha da cobrança ao enviar para a montagem', () => {
  it('pede a escolha para o Desmanchar indo para qualquer montagem', () => {
    expect(precisaEscolherCobrancaMontagem({ status: 'Em aberto', tipoExtra: 'desmanchar' }, 'Montagem')).toBe(true);
    expect(precisaEscolherCobrancaMontagem({ status: 'Produzindo', tipoExtra: 'desmanchar' }, 'Montagem Ailton')).toBe(true);
  });
  it('pede a escolha para o pedido de erro que avança para a montagem', () => {
    expect(precisaEscolherCobrancaMontagem({ status: 'Pespontando', erroDePedidoId: 'x' }, 'Montagem')).toBe(true);
  });
  it('não pede para bota comum, outros extras nem outros destinos', () => {
    expect(precisaEscolherCobrancaMontagem({ status: 'Pespontando' }, 'Montagem')).toBe(false);
    expect(precisaEscolherCobrancaMontagem({ status: 'Em aberto', tipoExtra: 'kit_faca' }, 'Montagem')).toBe(false);
    expect(precisaEscolherCobrancaMontagem({ status: 'Em aberto', tipoExtra: 'desmanchar' }, 'Expedição')).toBe(false);
  });
  it('pedido de erro que volta das etapas finais segue o retorno com justificativa', () => {
    expect(precisaEscolherCobrancaMontagem({ status: 'Expedição', erroDePedidoId: 'x' }, 'Montagem')).toBe(false);
  });
});

describe('Desmanchar: tamanhos conforme o modelo e passagem pela montagem', () => {
  it('lista só os tamanhos do modelo, como na ficha', () => {
    expect(getTamanhosForModelo('Bota Infantil')).toEqual(['24', '25', '26', '27', '28', '29', '30', '31', '32', '33']);
    expect(getTamanhosForModelo('City')).toEqual(['34', '35', '36', '37', '38', '39', '40']);
    expect(getTamanhosForModelo('Bota Tradicional')[0]).toBe('34');
    expect(getTamanhosForModelo('Bota Tradicional').at(-1)).toBe('45');
  });
  it('só o Desmanchar, entre os extras, pode ir para a montagem', () => {
    expect(isTransitionAllowed('Em aberto', 'Montagem', { tipoExtra: 'desmanchar' })).toBe(true);
    expect(isTransitionAllowed('Montagem', 'Baixa Montagem', { tipoExtra: 'desmanchar' })).toBe(true);
    expect(isTransitionAllowed('Em aberto', 'Montagem', { tipoExtra: 'kit_faca' })).toBe(false);
  });
});
