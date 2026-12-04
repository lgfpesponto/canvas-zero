import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EstoqueAdminPanel from './EstoqueAdminPanel';
import type { Order } from '@/contexts/AuthContext';

const mocks = vi.hoisted(() => ({ buscar: vi.fn(), update: vi.fn(), error: vi.fn(), success: vi.fn(), rows: [] as unknown[], eq: [] as [string, unknown][] }));
vi.mock('@/lib/estoqueReposicao', () => ({ buscarReposicaoEstoque: mocks.buscar }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => {
    const query: Record<string, any> = {};
    query.eq = (k: string, v: unknown) => { mocks.eq.push([k, v]); return query; };
    for (const method of ['like', 'order']) query[method] = () => query;
    query.select = () => query;
    query.range = async () => ({ data: mocks.rows, error: null });
    query.update = (payload: unknown) => {
      mocks.update(payload);
      const save: Record<string, any> = { eq: () => save, select: async () => ({ data: [{ id: 'saved' }], error: null }) };
      return save;
    };
    return query;
  },
} }));

const order = {
  id: 'a', numero: 'EST0013801', tamanho: '38', vendedor: 'Estoque', dataCriacao: '2026-12-04', horaCriacao: '15:00',
  skuEstoque: 'country-38', nomeProdutoEstoque: 'Country', fotos: ['https://example.com/foto.jpg'], quantidade: 1,
  status: 'Baixa Estoque', estoqueBaixado: false, extraDetalhes: { estoque_grade_id: 'grade-1' }, historico: [{ descricao: 'Pedido criado (grade)' }],
} as unknown as Order;
const irmao = { id: 'b', numero: 'EST0013901', tamanho: '39', vendedor: 'Estoque', sku_estoque: 'country-39', nome_produto_estoque: 'Country', estoque_baixado: false, extra_detalhes: { estoque_grade_id: 'grade-1' } };

beforeEach(() => { vi.clearAllMocks(); mocks.buscar.mockResolvedValue([]); mocks.rows = []; mocks.eq = []; });

describe('edição de dados para entrada no estoque', () => {
  it('bloqueia nome, foto e SKU de um produto já existente', async () => {
    mocks.buscar.mockResolvedValue([{ id: 'produto-existente' }]);
    render(<EstoqueAdminPanel order={order} />);
    fireEvent.click(screen.getByRole('button', { name: /^Editar$/ }));
    await waitFor(() => expect(screen.getByLabelText('SKU do estoque')).toBeDisabled());
    expect(screen.getByLabelText('Nome do produto de estoque')).toBeDisabled();
    expect(screen.getByLabelText('Link da foto do estoque')).toBeDisabled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('bloqueia alteração quando a conferência do cadastro falha', async () => {
    mocks.buscar.mockRejectedValue(new Error('sem conexão'));
    render(<EstoqueAdminPanel order={order} />);
    fireEvent.click(screen.getByRole('button', { name: /^Editar$/ }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(screen.getByLabelText('SKU do estoque')).toBeDisabled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('aplica a alteração aos irmãos da grade após confirmação, mantendo o tamanho no SKU', async () => {
    mocks.rows = [{ ...irmao, id: 'a', numero: order.numero, tamanho: '38' }, irmao, { ...irmao, id: 'fora', extra_detalhes: { estoque_grade_id: 'grade-2' } }];
    render(<EstoqueAdminPanel order={order} />);
    fireEvent.click(screen.getByRole('button', { name: /^Editar$/ }));
    await waitFor(() => expect(screen.getByLabelText('SKU do estoque')).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText('SKU do estoque'), { target: { value: 'novo-country-38' } });
    fireEvent.change(screen.getByLabelText('Nome do produto de estoque'), { target: { value: 'Novo Country' } });
    fireEvent.change(screen.getByLabelText('Link da foto do estoque'), { target: { value: 'https://example.com/nova.jpg' } });
    fireEvent.click(screen.getByRole('button', { name: /^Editar todos da mesma grade$/ }));
    await screen.findByRole('button', { name: 'Salvar nos 2 pedidos' });
    expect(mocks.update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nos 2 pedidos' }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
    expect(mocks.eq).toContainEqual(['extra_detalhes->>estoque_grade_id', 'grade-1']);
    expect(mocks.update).toHaveBeenNthCalledWith(1, { sku_estoque: 'novo-country-38', nome_produto_estoque: 'Novo Country', fotos: ['https://example.com/nova.jpg'] });
    expect(mocks.update).toHaveBeenNthCalledWith(2, { sku_estoque: 'novo-country-39', nome_produto_estoque: 'Novo Country', fotos: ['https://example.com/nova.jpg'] });
  });
  it('não altera nenhum irmão quando um deles é reposição', async () => {
    mocks.rows = [{ ...irmao, id: 'a', numero: order.numero, tamanho: '38' }, { ...irmao, extra_detalhes: { estoque_grade_id: 'grade-1', estoque_reposicao_id: 'produto-existente' } }];
    render(<EstoqueAdminPanel order={order} />);
    fireEvent.click(screen.getByRole('button', { name: /^Editar$/ }));
    await waitFor(() => expect(screen.getByLabelText('SKU do estoque')).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: /^Editar todos da mesma grade$/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar nos 2 pedidos' }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('não oferece edição em lote para pedido criado antes da grade', async () => {
    render(<EstoqueAdminPanel order={{ ...order, extraDetalhes: {} } as Order} />);
    fireEvent.click(screen.getByRole('button', { name: /^Editar$/ }));
    await waitFor(() => expect(screen.getByLabelText('SKU do estoque')).not.toBeDisabled());
    expect(screen.queryByRole('button', { name: /^Editar todos da mesma grade$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Salvar$/ })).toBeInTheDocument();
  });
});