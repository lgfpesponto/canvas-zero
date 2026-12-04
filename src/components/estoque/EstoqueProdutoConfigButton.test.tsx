import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EstoqueProdutoConfigButton from './EstoqueProdutoConfigButton';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: mocks.rpc, functions: { invoke: mocks.invoke },
} }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const produto = {
  id: 'existente-38', nome: 'Country', sku_base: 'country-38', tamanho: '38',
  quantidade: 2, preco: 260, foto_url: 'https://example.com/antiga.jpg',
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.invoke.mockResolvedValue({ error: null });
});

describe('configuração do produto de estoque existente', () => {
  it('salva nome, foto e SKU no cadastro apenas após confirmação, sem alterar pedidos ou ficha', async () => {
    render(<EstoqueProdutoConfigButton produto={produto} />);
    fireEvent.click(screen.getByRole('button', { name: 'Configurar produto' }));
    fireEvent.change(screen.getByLabelText('Nome do produto'), { target: { value: 'Country novo' } });
    fireEvent.change(screen.getByLabelText('Foto do produto'), { target: { value: 'https://example.com/nova.jpg' } });
    fireEvent.change(screen.getByLabelText('SKU tamanho 38'), { target: { value: 'novo-38' } });
    expect(mocks.rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar tudo' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('editar_produto_estoque', {
      _produto_id: 'existente-38', _nome: 'Country novo', _foto_url: 'https://example.com/nova.jpg',
      _preco: 260, _sku_base: 'novo-38', _preco_desconto: null, _limpar_desconto: true,
    }));
  });
});