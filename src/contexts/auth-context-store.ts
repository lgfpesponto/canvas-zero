import { createContext } from 'react';
import type { AuthContextType } from './AuthContext';

// Keep context identity separate from the provider's frequently updated helpers.
// Older consumers and refreshed providers must always share this same object.
export const AuthContext = createContext<AuthContextType | null>(null);