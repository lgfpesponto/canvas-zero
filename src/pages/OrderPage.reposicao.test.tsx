import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrderPage from './OrderPage';

const mocks = vi.hoisted(() => ({ buscar: vi.fn(), addOrder: vi.fn(), user: { id: 'test-admin', nomeCompleto: 'Estoque', nomeUsuario: 'teste', role: 'admin_master' }, empty: [] }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isLoggedIn: true, isAdmin: true, user: mocks.user, allProfiles: mocks.empty, addOrder: mocks.addOrder, addOrderBatch: vi.fn(), loading: false }),
  formatBrasiliaDate: () => '2026-12-04', formatBrasiliaTime: () => '15:00', lastAddOrderErrorMessage: () => '',
}));
vi.mock('@/lib/estoqueReposicao', () => ({ buscarReposicaoEstoque: mocks.buscar }));
vi.mock('@/hooks/useAutoOrderNumero', () => ({ useAutoOrderNumero: () => ({ isAuto: false, prefixo: '', autoNumero: '' }), garantirPrefixo: (v: string) => v }));
vi.mock('@/hooks/useCheckDuplicateOrder', () => ({ useCheckDuplicateOrder: () => ({ isDuplicate: false }), DUPLICATE_MSG: '' }));
vi.mock('@/hooks/useCustomOptions', () => ({ useCustomOptions: () => ({ getByCategoria: () => mocks.empty }) }));
vi.mock('@/hooks/useFichaVariacoesLookup', () => ({ useFichaVariacoesLookup: () => ({ items: mocks.empty, findFichaPrice: () => undefined, findFichaPriceContextual: () => undefined, getByCustomCategory: () => mocks.empty, findFotoByName: () => null, loading: false }) }));
vi.mock('@/hooks/useDynamicFieldFilter', () => ({ useDynamicFieldFilter: () => ({ getFilteredOptions: () => null }) }));
vi.mock('@/integrations/supabase/client', () => {
  const query: any = new Proxy({}, { get: (_, key) => key === 'then' ? (resolve: (v: unknown) => void) => Promise.resolve({ data: [], error: null }).then(resolve) : () => query });
  return { supabase: { from: () => query, rpc: () => query } };
});

const produto = { id: 'p38', nome: 'Bota Country', tamanho: '38', sku_base: 'country-38', foto_url: 'https://example.com/country.jpg', ficha_snapshot: { modelo: 'Botina', genero: 'Feminino', tipo_couro_cano: 'Látego', cor_couro_cano: 'Preto', solado: 'PVC' } };
const abrir = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
  <MemoryRouter initialEntries={[{ pathname: '/pedido', state: { templateData: { nomeProdutoEstoque: 'Bota Country', tamanho: '38' } } }]}><OrderPage /></MemoryRouter>
</QueryClientProvider>);

beforeEach(() => { vi.clearAllMocks(); mocks.buscar.mockResolvedValue([produto]); });
describe('confirmação de reposição no formulário de produção', () => {
  it('só preenche foto e ficha depois do Sim, e bloqueia foto e nome', async () => {
    abrir();
    const foto = screen.getByPlaceholderText('Cole o link do Google Drive aqui...');
    expect(foto).toHaveValue('');
    fireEvent.click(await screen.findByRole('button', { name: 'Sim, preencher dados' }, { timeout: 5000 }));
    await waitFor(() => expect(foto).toHaveValue('https://example.com/country.jpg'));
    expect(foto).toHaveAttribute('readonly');
    expect(screen.getByPlaceholderText('Ex: Bota Country Marrom')).toHaveValue('Bota Country');
    expect(screen.getByPlaceholderText('Ex: Bota Country Marrom')).toHaveAttribute('readonly');
    const campoModelo = screen.getByText('Modelo', { exact: true }).closest('div')?.querySelector('[role="combobox"]');
    expect(campoModelo).toHaveTextContent('Botina');
    expect(mocks.addOrder).not.toHaveBeenCalled();
  });
  it('o Não exige outro nome e não importa a foto do produto existente', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Não, é outro produto' }, { timeout: 5000 }));
    expect(screen.getByPlaceholderText('Ex: Bota Country Marrom')).toHaveValue('');
    expect(screen.getByPlaceholderText('Cole o link do Google Drive aqui...')).toHaveValue('');
    expect(screen.getByPlaceholderText('Ex: Bota Country Marrom')).not.toHaveAttribute('readonly');
    expect(mocks.addOrder).not.toHaveBeenCalled();
  });
});
