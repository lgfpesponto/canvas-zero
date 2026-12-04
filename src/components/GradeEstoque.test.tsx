import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GradeEstoque from './GradeEstoque';

describe('SKU de grade de reposição', () => {
  it('não aceita SKU digitado e troca o sufixo junto com o tamanho', () => {
    render(<GradeEstoque open onOpenChange={vi.fn()} onConfirm={vi.fn()} numeroPedidoBase="EST001"
      requireSku skuReadOnly suggestSkuBase="country" initialItems={[{ tamanho: '38', quantidade: 1, sku: 'alterado-38' }]}
      skusPorTamanho={{ '38': 'country-38', '39': 'country-39' }} />);
    const sku = screen.getByPlaceholderText('SKU');
    expect(sku).toHaveValue('country-38');
    expect(sku).toHaveAttribute('readonly');
    fireEvent.change(sku, { target: { value: 'sku-modificado' } });
    expect(sku).toHaveValue('country-38');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '39' } });
    expect(sku).toHaveValue('country-39');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '40' } });
    expect(sku).toHaveValue('country-40');
  });
});