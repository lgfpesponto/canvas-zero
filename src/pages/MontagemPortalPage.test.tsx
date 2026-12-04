import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MontagemPortalPage from './MontagemPortalPage';

const mocks = vi.hoisted(() => ({ scan: vi.fn(), rpc: vi.fn(), pdf: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  isLoggedIn: true, role: 'montagem', user: { nomeCompleto: 'Montador' }, logout: vi.fn(), loading: false,
}) }));
vi.mock('@/hooks/useOrders', () => ({ fetchOrderByScan: mocks.scan }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/lib/pdfGenerators', () => ({ generateBaixaMontagemPDF: mocks.pdf, generateBaixaMontagemResumidoPDF: vi.fn(), generateBaixaMontagemResumidoPeriodoPDF: vi.fn(), generateBaixaMontagemPeriodoPDF: vi.fn(), agruparBaixaMontagem: () => [] }));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
beforeEach(() => { vi.clearAllMocks(); });
afterEach(cleanup);

describe('baixa montagem encaminha a cobrança correta ao relatório', () => {
  it.each([
    { conserto: true, erro: false, valor: 11.5 },
    { conserto: false, erro: false, valor: 23 },
    { conserto: false, erro: true, valor: 0 },
  ])('cobra $valor por unidade (conserto=$conserto, erro=$erro)', async ({ conserto, erro, valor }) => {
    mocks.scan.mockResolvedValue({ id: 'pedido-1', numero: 'PEDIDO01', modelo: 'City', quantidade: 2, status: 'Montagem Ailton' });
    mocks.rpc.mockResolvedValue({ data: { modelo: 'City', quantidade: 2, status_anterior: 'Montagem Ailton', conserto_1pe: conserto, erro_montagem: erro }, error: null });
    render(<MemoryRouter><MontagemPortalPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /COMEÇAR BAIXA/ }));
    fireEvent.change(screen.getByPlaceholderText('Toque aqui e comece'), { target: { value: 'PEDIDO01' } });
    fireEvent.keyDown(screen.getByPlaceholderText('Toque aqui e comece'), { key: 'Enter' });
    await waitFor(() => expect(screen.getByRole('button', { name: /IMPRIMIR PDF/ })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: /IMPRIMIR PDF/ }));
    expect(mocks.rpc).toHaveBeenCalledWith('montagem_baixar_pedido', { _order_id: 'pedido-1' });
    expect(mocks.pdf).toHaveBeenCalledWith([expect.objectContaining({
      numero: 'PEDIDO01', modelo: 'City', quantidade: 2, valorUnit: valor, conserto1Pe: conserto, erroMontagem: erro,
    })], 'Montador');
    const items = mocks.pdf.mock.calls[0][0];
    expect(items.reduce((total: number, item: { valorUnit: number; quantidade: number }) => total + item.valorUnit * item.quantidade, 0)).toBe(valor * 2);
  });
});