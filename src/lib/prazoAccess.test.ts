import { describe, expect, it } from 'vitest';
import { canAccessPrazo } from './prazoAccess';

describe('acesso à página Prazo', () => {
  it('permite somente admin_master', () => {
    expect(canAccessPrazo('admin_master')).toBe(true);
    for (const role of ['admin_producao', 'vendedor_comissao', 'vendedor', 'montagem', 'bordado', 'corte', undefined, null, '']) {
      expect(canAccessPrazo(role)).toBe(false);
    }
  });
});