import { describe, expect, it } from 'vitest';
import { sugerirViesPontaCano, CORES_VIES_PONTA_CANO, ordenarComSugestao } from './corSugestoes';
import { findRemovedVariacoes } from './templateValidation';
import { fichaEstoqueParaFormulario } from './estoqueGrade';
import { dbRowToOrder, orderToDbRow, CAMEL_TO_SNAKE } from './order-logic';
import { recomputeSubtotal } from './recomputeOrderPrice';
import { buildBotaComposicao } from './estoqueOrderComposition';
import type { Order } from '@/contexts/AuthContext';

const campos = [{ id: 'vies', slug: 'vies_ponta_cano', nome: 'Viés ponta cano' }];
const variacoes = CORES_VIES_PONTA_CANO.map((nome, i) => ({ id: String(i), campo_id: 'vies', nome }));

describe('viés ponta cano da ficha bota', () => {
  it.each(['Preto', 'Malhado', 'Preto e Branco', 'Marrom', 'Café', 'Nescau', 'Chocolate', 'Whisky', 'Tabaco'])('recomenda Preto para couro %s', cor => {
    expect(sugerirViesPontaCano(cor)).toBe('Preto');
  });
  it.each([['Off White', 'Branco'], ['Branca', 'Branco'], ['Areia', 'Bege'], ['Rosa', 'Rosa'], ['Vermelha', 'Vermelho'], ['Telha', 'Vermelho'], ['Azul petróleo', 'Azul']])('recomenda %s → %s', (cor, vies) => {
    expect(sugerirViesPontaCano(cor)).toBe(vies);
  });
  it('mantém sete cores e coloca a sugestão no topo sem retirar outras escolhas', () => {
    expect(CORES_VIES_PONTA_CANO).toEqual(['Vermelho', 'Rosa', 'Bege', 'Café', 'Preto', 'Branco', 'Azul']);
    const opcoes = ordenarComSugestao(CORES_VIES_PONTA_CANO, [sugerirViesPontaCano('Marrom')]);
    expect(opcoes[0]).toBe('Preto');
    expect(opcoes).toHaveLength(7);
  });
  it('bloqueia modelos antigos sem o campo, até a edição salvar uma variação válida', () => {
    expect(findRemovedVariacoes({ modelo: 'Bota Tradicional' }, campos, variacoes)).toHaveLength(1);
    expect(findRemovedVariacoes({ viesPontaCano: '' }, campos, variacoes)).toHaveLength(1);
    expect(findRemovedVariacoes({ viesPontaCano: 'Preto' }, campos, variacoes)).toEqual([]);
  });
  it('aceita variação adicionada e bloqueia uma excluída ou todas excluídas', () => {
    expect(findRemovedVariacoes({ viesPontaCano: 'Verde' }, campos, [...variacoes, { id: 'verde', campo_id: 'vies', nome: 'Verde' }])).toEqual([]);
    expect(findRemovedVariacoes({ viesPontaCano: 'Preto' }, campos, variacoes.filter(v => v.nome !== 'Preto'))).toHaveLength(1);
    expect(findRemovedVariacoes({ viesPontaCano: 'Preto' }, campos, [])).toHaveLength(1);
  });
  it('não exige viés em modelos de cinto', () => {
    expect(findRemovedVariacoes({ modelo: 'Cinto' }, [], [])).toEqual([]);
  });
  it('reposição completa apenas o campo ausente e preserva a seleção anterior do vivo', () => {
    const snap = { modelo: 'Bota Tradicional', cor_couro_cano: 'Marrom', cor_vivo: 'Rosa', nome: 'Country', sku: 'country-38' };
    expect(fichaEstoqueParaFormulario(snap)).toMatchObject({ viesPontaCano: 'Preto', corVivo: 'Rosa', nome: 'Country', sku: 'country-38' });
    expect(snap).not.toHaveProperty('vies_ponta_cano');
    expect(fichaEstoqueParaFormulario({ ...snap, vies_ponta_cano: 'Café' }).viesPontaCano).toBe('Café');
  });
  it('grava e recupera o campo separado do vivo lateral, também em atualização parcial', () => {
    const order = dbRowToOrder({ vies_ponta_cano: 'Vermelho', cor_vivo: 'Branco' });
    expect(order.viesPontaCano).toBe('Vermelho');
    expect(order.corVivo).toBe('Branco');
    expect(orderToDbRow(order, 'test-user')).toMatchObject({ vies_ponta_cano: 'Vermelho', cor_vivo: 'Branco' });
    expect(CAMEL_TO_SNAKE.viesPontaCano).toBe('vies_ponta_cano');
  });
  it('usa o preço configurado do viés no pedido e na composição de estoque, sem adicional fixo', () => {
    const order = { modelo: '', quantidade: 1, viesPontaCano: 'Preto' } as Order;
    const price = (nome: string, cat: string) => cat === 'vies_ponta_cano' && nome === 'Preto' ? 12 : 0;
    expect(recomputeSubtotal(order, price)).toBe(12);
    expect(recomputeSubtotal(order, () => 0)).toBe(0);
    expect(buildBotaComposicao({ ficha_snapshot: { vies_ponta_cano: 'Preto' } }, price).subtotalFicha).toBe(12);
  });
});