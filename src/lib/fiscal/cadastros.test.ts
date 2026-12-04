import { describe, expect, it } from 'vitest';
import { dadosCadastroFiscal, filtrarCadastrosFiscais } from './cadastros';
describe('cadastros reutilizáveis da NF-e', () => {
  it('salva dados do cliente e endereço sem os dados do pedido', () => {
    const result = dadosCadastroFiscal('cliente', { nome: 'Ana', cpf_cnpj: '123.456.789-01', logradouro: 'Rua A', numero: '12', uf: 'sp', ind_ie_dest: 1, itens: ['bota'], frete: 30, _form: { pedido: '123' } });
    expect(result).toMatchObject({ nome: 'Ana', cpf_cnpj: '12345678901', logradouro: 'Rua A', numero: '12', uf: 'SP', ind_ie_dest: 1 });
    expect(result).not.toHaveProperty('itens'); expect(result).not.toHaveProperty('frete'); expect(result).not.toHaveProperty('_form');
  });
  it('salva transportadora e veículo sem volumes ou pesos da nota', () => {
    const result = dadosCadastroFiscal('transportadora', { razao: 'Transporte A', cnpj: '02.139.487/0001-13', placa: 'ABC1D23', ufPlaca: 'sp', qVol: '5', pesoB: '10', modFrete: 1 });
    expect(result).toMatchObject({ razao: 'Transporte A', cnpj: '02139487000113', placa: 'ABC1D23', ufPlaca: 'SP' });
    expect(result).not.toHaveProperty('qVol'); expect(result).not.toHaveProperty('pesoB'); expect(result).not.toHaveProperty('modFrete');
  });
  it('busca clientes por nome sem acento ou documento formatado', () => {
    const rows = [{ nome: 'João', cpf_cnpj: '12345678901' }, { nome: 'Maria', cpf_cnpj: '98765432100' }];
    expect(filtrarCadastrosFiscais(rows, 'joao', 'cliente')).toEqual([rows[0]]);
    expect(filtrarCadastrosFiscais(rows, '123.456', 'cliente')).toEqual([rows[0]]);
  });
  it('busca transportadora pela razão social', () => {
    expect(filtrarCadastrosFiscais([{ razao: 'Transportes Sul', cnpj: '123' }], 'sul', 'transportadora')).toHaveLength(1);
  });
});