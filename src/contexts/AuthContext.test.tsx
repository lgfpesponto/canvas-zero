import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from './auth-context-store';
import { useAuth, type AuthContextType } from './AuthContext';

describe('identidade do contexto de autenticação', () => {
  it('consumidores leem o objeto compartilhado pelo provedor', () => {
    const value = { user: null, isLoggedIn: false, loading: false } as AuthContextType;
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthContext.Provider value={value}>{children}</AuthContext.Provider>,
    });
    expect(result.current).toBe(value);
    expect(result.current.isLoggedIn).toBe(false);
  });

  it('não permite usar autenticação fora do provedor', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used within AuthProvider');
    } finally {
      consoleError.mockRestore();
    }
  });
});