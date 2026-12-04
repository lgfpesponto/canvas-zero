import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import BulkProgressChanger from './BulkProgressChanger';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), done: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ updateOrderStatus: mocks.update }),
  PRODUCTION_STATUSES: ['Montagem', 'Montagem Ailton', 'Baixa Montagem', 'Expedição'],
  EXTRAS_STATUSES: [], BELT_STATUSES: [],
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: mocks.rpc,
  from: () => ({ select: () => ({ in: async () => ({ data: [{
    id: 'pedido-1', numero: 'PEDIDO01', status: 'Expedição', tipo_extra: null, historico: [],
  }], error: null }) }) }),
} }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: ReactNode }) =>
    <select aria-label="Novo progresso" value={value} onChange={e => onValueChange(e.target.value)}><option value="" />{children}</select>,
  SelectTrigger: () => null, SelectValue: () => null,
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value }: { children: ReactNode; value: string }) => <option value={value}>{children}</option>,
}));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
beforeEach(() => { vi.clearAllMocks(); mocks.rpc.mockResolvedValue({ error: null }); });
afterEach(cleanup);

describe('opções de retorno para montagem', () => {
  it.each([
    ['CONSERTO 1 PÉ', 'montagem_marcar_conserto', 'Montagem'],
    ['CONSERTO 1 PÉ', 'montagem_marcar_conserto', 'Montagem Ailton'],
    ['ERRO MONTAGEM', 'montagem_marcar_erro', 'Montagem'],
  ])('%s usa %s com destino %s', async (opcao, rpc, destino) => {
    render(<BulkProgressChanger ids={['pedido-1']} onDone={mocks.done} formatDateBR={d => d || ''} />);
    await waitFor(() => expect(screen.getByRole('option', { name: destino })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Novo progresso'), { target: { value: destino } });
    fireEvent.click(screen.getByRole('button', { name: 'Mudar progresso' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sim, voltar etapa' }));
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(opcao) }));
    await waitFor(() => expect(mocks.done).toHaveBeenCalledOnce());
    expect(mocks.rpc).toHaveBeenCalledWith(rpc, { _order_id: 'pedido-1', _destino: destino, _motivo: null });
    expect(mocks.update).not.toHaveBeenCalled();
  });
});