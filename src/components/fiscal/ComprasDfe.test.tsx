import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import ComprasDfe from './ComprasDfe';

const mocks = vi.hoisted(() => ({ chamar: vi.fn(), error: vi.fn(), excluir: vi.fn(), role: 'admin_master', notas: [] as any[] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { role: mocks.role } }) }));
vi.mock('@/lib/fiscal/proxyProvider', () => ({ chamar: mocks.chamar }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, warning: vi.fn(), success: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (table: string) => ({
    select: () => ({ order: () => ({ limit: () => table === 'nfe_config'
      ? { maybeSingle: async () => ({ data: { ambiente: 2 } }) }
      : Promise.resolve({ data: [...mocks.notas], error: null }) }) }),
    delete: () => ({ eq: (_: string, id: string) => ({ select: async () => {
      mocks.excluir(id);
      mocks.notas = mocks.notas.filter(n => n.id !== id);
      return { data: [{ id }], error: null };
    } }) }),
  }) },
}));

beforeEach(() => {
  mocks.role = 'admin_master';
  mocks.notas = Array.from({ length: 25 }, (_, i) => ({
    id: String(i), nome_emitente: i === 24 ? 'Fornecedor procurado' : `Fornecedor ${i}`,
    chave_acesso: String(i).padStart(44, '0'),
    data_emissao: '2026-12-03T12:00:00-03:00', valor_total: 100, situacao_nfe: '1', manifestacao: null, xml_completo: null,
  }));
  mocks.chamar.mockReset();
});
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
describe('ações em lote de compras', () => {
  it('preserva seleção entre páginas e filtros', async () => {
    render(<ComprasDfe />);
    await screen.findByText('Fornecedor 0');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar Fornecedor 0' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar Fornecedor procurado' }));
    fireEvent.change(screen.getByLabelText('Buscar nas compras recebidas'), { target: { value: 'Fornecedor 0' } });
    fireEvent.click(screen.getByRole('button', { name: /^Filtrar$/ }));
    expect(screen.getByRole('checkbox', { name: 'Selecionar Fornecedor 0' })).toBeChecked();
    expect(screen.getByText('2 selecionada(s)')).toBeInTheDocument();
  });
  it('dá ciência somente às pendentes, sequencialmente com pausa de 10 segundos', async () => {
    mocks.notas = mocks.notas.slice(0, 3);
    mocks.notas[2].manifestacao = 'ciencia';
    const inicio: number[] = [];
    mocks.chamar.mockImplementation(async (_acao, payload) => {
      inicio.push(Date.now());
      const nota = mocks.notas.find(n => n.chave_acesso === payload.chNFe);
      if (nota) nota.manifestacao = 'ciencia';
      return { ok: true, cStat: '135' };
    });
    render(<ComprasDfe />);
    await screen.findByText('Fornecedor 0');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar página' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dar ciência selecionadas (2)' }));
    expect(mocks.chamar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar ciência' }));
    await waitFor(() => expect(mocks.chamar).toHaveBeenCalledTimes(2), { timeout: 14000 });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Parar lote' })).not.toBeInTheDocument());
    expect(inicio[1] - inicio[0]).toBeGreaterThanOrEqual(10000);
    expect(mocks.chamar.mock.calls.map(c => c[1].chNFe)).toEqual(['0'.repeat(44), '1'.padStart(44, '0')]);
    expect(screen.getByText('1 selecionada(s)')).toBeInTheDocument();
  }, 18000);
  it('interrompe no 656 mantendo pendentes selecionadas e permite nova ação', async () => {
    mocks.notas = mocks.notas.slice(0, 2);
    mocks.chamar.mockResolvedValue({ ok: false, cStat: '656', xMotivo: 'Consumo Indevido' });
    render(<ComprasDfe />);
    await screen.findByText('Fornecedor 0');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar página' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dar ciência selecionadas (2)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar ciência' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dar ciência selecionadas (2)' })).toBeEnabled());
    expect(mocks.chamar).toHaveBeenCalledOnce();
    expect(screen.getByText('2 selecionada(s)')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('656');
  });
  it('exclui apenas as selecionadas após confirmação e lê a lista atualizada', async () => {
    render(<ComprasDfe />);
    await screen.findByText('Fornecedor 0');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar Fornecedor 0' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionadas' }));
    expect(mocks.excluir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(mocks.excluir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionadas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));
    await waitFor(() => expect(screen.queryByText('Fornecedor 0')).not.toBeInTheDocument());
    expect(mocks.excluir).toHaveBeenCalledExactlyOnceWith('0');
    expect(screen.getByText('Fornecedor 1')).toBeInTheDocument();
    expect(screen.getByText('0 selecionada(s)')).toBeInTheDocument();
    expect(mocks.chamar).not.toHaveBeenCalled();
  });
  it('admin_producao não tem ação de excluir compras', async () => {
    mocks.role = 'admin_producao';
    render(<ComprasDfe />);
    await screen.findByText('Fornecedor 0');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar página' }));
    expect(screen.queryByRole('button', { name: 'Excluir selecionadas' })).not.toBeInTheDocument();
    expect(mocks.excluir).not.toHaveBeenCalled();
  });
});
