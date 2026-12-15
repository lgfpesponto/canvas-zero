import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import VendedorDashboard from './VendedorDashboard';

const mocked = vi.hoisted(() => ({ role: 'vendedor', rpc: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'seller-one', nomeCompleto: 'Vendedor Um' }, role: mocked.role }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: mocked.rpc,
  from: () => ({ select: () => ({ order: () => ({ range: async () => ({ data: [] }) }) }) }),
} }));
vi.mock('@/components/CommissionPanel', () => ({ default: () => null }));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => children,
  LineChart: () => null, Line: () => null, XAxis: () => null, YAxis: () => null,
  CartesianGrid: () => null, Tooltip: () => null, Legend: () => null,
}));
const mount = (url = '/') => render(<MemoryRouter initialEntries={[url]}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><VendedorDashboard /></QueryClientProvider></MemoryRouter>);
const chartCalls = () => mocked.rpc.mock.calls.filter(([name]) => name === 'get_sales_chart_vendedor');
beforeEach(() => { cleanup(); mocked.role = 'vendedor'; mocked.rpc.mockReset().mockResolvedValue({ data: [], error: null }); });

describe('gráfico do vendedor', () => {
  it.each(['vendedor', 'vendedor_comissao'])('consulta própria sem parâmetro de vendedor para %s', async role => {
    mocked.role = role;
    mount();
    await waitFor(() => expect(chartCalls()).toHaveLength(1));
    expect(chartCalls()[0][1]).toEqual({ start_date: expect.any(String), end_date: expect.any(String), bucket_mode: 'mes', products: ['bota', 'bota_pronta_entrega'] });
    expect(screen.queryByRole('button', { name: /Vendedores/ })).toBeNull();
  });
  it('período curto da URL usa dia e semana com vários produtos', async () => {
    mount('/?vendas_periodo=custom&vendas_inicio=2026-12-01&vendas_fim=2026-12-20&vendas_produtos=bota,cinto');
    await waitFor(() => expect(chartCalls()).toHaveLength(1));
    expect(chartCalls()[0][1]).toEqual({ start_date: '2026-12-01', end_date: '2026-12-20', bucket_mode: 'dia_semana', products: ['bota', 'cinto'] });
    fireEvent.change(screen.getByLabelText('Data inicial'), { target: { value: '2025-01-01' } });
    await waitFor(() => expect(chartCalls().at(-1)![1].bucket_mode).toBe('ano'));
  });
  it('datas inválidas não consultam o servidor', async () => {
    mount('/?vendas_periodo=custom&vendas_inicio=2026-12-20&vendas_fim=2026-12-01');
    await waitFor(() => expect(mocked.rpc).toHaveBeenCalledWith('get_production_counts', expect.any(Object)));
    expect(chartCalls()).toHaveLength(0);
  });
  it('nenhum produto marcado consulta todos', async () => {
    mount('/?vendas_produtos=');
    await waitFor(() => expect(chartCalls()).toHaveLength(1));
    expect(chartCalls()[0][1].products).toBeNull();
  });
});
