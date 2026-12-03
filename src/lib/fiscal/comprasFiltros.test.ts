import { describe, expect, it } from 'vitest';
import { COMPRAS_FILTROS_VAZIOS as vazio, filtrarCompras, chaveDfeValida } from './comprasFiltros';

const notas = [
  { id: 'a', nome_emitente: 'Confecções Leandro', cnpj_emitente: '02139487000113', data_emissao: '2026-12-03T23:00:00-03:00', situacao_nfe: '1', manifestacao: 'ciencia', xml_completo: '<nfe/>' },
  { id: 'b', nome_emitente: 'Outro fornecedor', data_emissao: '2026-12-04T00:01:00-03:00', situacao_nfe: '3', manifestacao: null, xml_completo: null },
];
describe('filtros de compras', () => {
  it('busca fornecedor sem depender de acentos', () => expect(filtrarCompras(notas, { ...vazio, busca: 'confeccoes' }).map(n => n.id)).toEqual(['a']));
  it('busca CNPJ com pontuação', () => expect(filtrarCompras(notas, { ...vazio, busca: '02.139.487/0001-13' }).map(n => n.id)).toEqual(['a']));
  it('inclui o dia final inteiro no horário brasileiro', () => expect(filtrarCompras(notas, { ...vazio, de: '2026-12-03', ate: '2026-12-03' }).map(n => n.id)).toEqual(['a']));
  it('mantém situação fiscal independente do XML completo', () => expect(filtrarCompras(notas, { ...vazio, situacao: '3' }).map(n => n.id)).toEqual(['b']));
  it('filtra ciência pendente', () => expect(filtrarCompras(notas, { ...vazio, ciencia: 'pendente' }).map(n => n.id)).toEqual(['b']));
  it('filtra XML completo', () => expect(filtrarCompras(notas, { ...vazio, xml: 'completo' }).map(n => n.id)).toEqual(['a']));
  it('combina todos os critérios', () => expect(filtrarCompras(notas, { ...vazio, busca: 'Leandro', situacao: '3', xml: 'completo' })).toEqual([]));
  it('limpar retorna todas as notas', () => expect(filtrarCompras(notas, vazio)).toHaveLength(2));
  it('consulta chave apenas com 44 dígitos', () => {
    expect(chaveDfeValida('1'.repeat(44))).toBe(true);
    expect(chaveDfeValida('1'.repeat(43))).toBe(false);
    expect(chaveDfeValida('a'.repeat(44))).toBe(false);
  });
});