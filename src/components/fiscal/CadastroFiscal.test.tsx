import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CadastroFiscal from './CadastroFiscal';

const mocks = vi.hoisted(() => ({ rows: [] as any[], save: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({
  select: () => { const q = { order: () => q, range: async () => ({ data: [...mocks.rows], error: null }) }; return q; },
  insert: (payload: any) => ({ select: () => ({ single: async () => { mocks.save(payload); const row = { ...payload, id: 'novo' }; mocks.rows.push(row); return { data: row, error: null }; } }) }),
  update: (payload: any) => ({ eq: (_: string, id: string) => ({ select: () => ({ single: async () => { mocks.save(payload, id); mocks.rows = mocks.rows.map(r => r.id === id ? { ...r, ...payload } : r); return { data: { id }, error: null }; } }) }) }),
}) } }));
beforeEach(() => { mocks.rows = []; vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe('salvar e reutilizar dados fiscais', () => {
  it('salva cliente, busca por nome e só preenche após clicar no botão', async () => {
    const preencher = vi.fn();
    render(<CadastroFiscal tipo="cliente" dados={{ nome: 'João', cpf_cnpj: '123.456.789-01', logradouro: 'Rua A', numero: '12', itens: ['bota'] }} onPreencher={preencher} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar cliente' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Salvar cliente' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
    await screen.findByRole('option', { name: 'João — 12345678901' });
    fireEvent.change(screen.getByLabelText('Buscar cliente'), { target: { value: 'joao' } });
    fireEvent.change(screen.getByLabelText('Selecionar cliente'), { target: { value: 'novo' } });
    expect(preencher).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Preencher dados' }));
    expect(preencher).toHaveBeenCalledWith(expect.objectContaining({ nome: 'João', logradouro: 'Rua A', numero: '12' }), 'novo');
    expect(preencher.mock.calls[0][0]).not.toHaveProperty('itens');
  });
  it('reutiliza transportadora sem copiar pesos e volumes', async () => {
    const preencher = vi.fn();
    render(<CadastroFiscal tipo="transportadora" dados={{ razao: 'Transporte Sul', cnpj: '02139487000113', endereco: 'Rua B', placa: 'ABC1D23', qVol: '10', pesoB: '50' }} onPreencher={preencher} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar transportadora' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Salvar transportadora' }));
    await screen.findByRole('option', { name: 'Transporte Sul — 02139487000113' });
    fireEvent.change(screen.getByLabelText('Buscar transportadora'), { target: { value: 'sul' } });
    fireEvent.change(screen.getByLabelText('Selecionar transportadora'), { target: { value: 'novo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preencher dados' }));
    expect(preencher).toHaveBeenCalledWith(expect.objectContaining({ endereco: 'Rua B', placa: 'ABC1D23' }), 'novo');
    expect(preencher.mock.calls[0][0]).not.toHaveProperty('qVol');
    expect(preencher.mock.calls[0][0]).not.toHaveProperty('pesoB');
  });
  it('não altera cadastro existente sem confirmação', async () => {
    mocks.rows = [{ id: 'existente', nome: 'Ana', cpf_cnpj: '12345678901' }];
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<CadastroFiscal tipo="cliente" dados={{ nome: 'Ana atualizado', cpf_cnpj: '12345678901' }} onPreencher={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar cliente' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Salvar cliente' }));
    expect(window.confirm).toHaveBeenCalledOnce();
    expect(mocks.save).not.toHaveBeenCalled();
  });
});