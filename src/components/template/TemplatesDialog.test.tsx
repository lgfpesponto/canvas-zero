import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TemplatesDialog } from './TemplatesDialog';
import { findRemovedVariacoes } from '@/lib/templateValidation';

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/lib/fichaFilterKeys', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/fichaFilterKeys')>(),
  useFichaFilterKeys: () => [],
}));

const campos = [{ id: 'vies', slug: 'vies_ponta_cano', nome: 'Viés ponta cano' }];
const variacoes = [{ id: 'preto', campo_id: 'vies', nome: 'Preto' }];
const template = { id: 'modelo-1', nome: 'Bota Country', form_data: { modelo: 'Bota Tradicional' } };
const validity = (form: Record<string, unknown>) => {
  const removed = findRemovedVariacoes(form, campos, variacoes);
  return new Map([[template.id, { valid: removed.length === 0, removed }]]);
};
const props = () => ({
  open: true, onOpenChange: vi.fn(), templates: [template], search: '', onSearchChange: vi.fn(),
  selectedIds: [template.id], onToggleSelect: vi.fn(), onClearSelection: vi.fn(),
  onUse: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onSendMany: vi.fn(),
  tipo: 'bota' as const, validityById: validity(template.form_data),
});

describe('modelos precisam atualizar o viés antes de usar', () => {
  it('bloqueia preenchimento e envio em lote sem o campo e libera após salvar a edição', () => {
    const p = props();
    const view = render(<TemplatesDialog {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preencher' }));
    fireEvent.click(screen.getByRole('button', { name: /^Enviar$/ }));
    expect(p.onUse).not.toHaveBeenCalled();
    expect(p.onSendMany).not.toHaveBeenCalled();
    const atualizado = { ...template, form_data: { ...template.form_data, viesPontaCano: 'Preto' } };
    view.rerender(<TemplatesDialog {...p} templates={[atualizado]} validityById={validity(atualizado.form_data)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preencher' }));
    expect(p.onUse).toHaveBeenCalledWith(atualizado);
  });
  it('o scanner também bloqueia modelos desatualizados e libera após edição', () => {
    const p = props();
    const view = render(<TemplatesDialog {...p} />);
    const scan = () => {
      for (const key of '7EMODEL:modelo-1') fireEvent.keyDown(window, { key });
      fireEvent.keyDown(window, { key: 'Enter' });
    };
    scan();
    expect(p.onUse).not.toHaveBeenCalled();
    const atualizado = { ...template, form_data: { ...template.form_data, viesPontaCano: 'Preto' } };
    view.rerender(<TemplatesDialog {...p} templates={[atualizado]} validityById={validity(atualizado.form_data)} />);
    scan();
    expect(p.onUse).toHaveBeenCalledWith(atualizado);
  });
});