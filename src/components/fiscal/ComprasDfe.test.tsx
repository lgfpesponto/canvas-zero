import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import ComprasDfe from './ComprasDfe';

const mocks = vi.hoisted(() => ({ chamar: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/fiscal/proxyProvider', () => ({ chamar: mocks.chamar }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, warning: vi.fn(), success: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (table: string) => ({ select: () => ({ order: () => ({ limit: () => table === 'nfe_config'
    ? { maybeSingle: async () => ({ data: { ambiente: 2 } }) }
    : Promise.resolve({ data: Array.from({ length: 25 }, (_, i) => ({
      id: String(i), nome_emitente: i === 24 ? 'Fornecedor procurado' : `Fornecedor ${i}`,
      data_emissao: '2026-12-03T12:00:00-03:00', valor_total: 100, situacao_nfe: '1', manifestacao: null, xml_completo: null,
    })), error: null }) }) }) }) },
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('busca de compras na tela', () => {
  it('encontra fornecedor fora da primeira página e limpa sem consultar a SEFAZ', async () => {
    render(<ComprasDfe />);
    await waitFor(() => expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(21));
    fireEvent.change(screen.getByLabelText('Buscar nas compras recebidas'), { target: { value: 'Fornecedor procurado' } });
    fireEvent.click(screen.getByRole('button', { name: /^Filtrar$/ }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('Fornecedor procurado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(21);
    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(6);
    expect(mocks.chamar).not.toHaveBeenCalled();
  });
  it('não envia chave inválida à SEFAZ', async () => {
    render(<ComprasDfe />);
    await screen.findByText('Fornecedor 0');
    fireEvent.change(screen.getByLabelText('Buscar na SEFAZ por chave de acesso'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Consultar chave' }));
    expect(mocks.chamar).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledOnce();
  });
});