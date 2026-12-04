import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface FichaVariacaoItem {
  nome: string;
  preco_adicional: number;
  categoria_slug: string;
  relacionamento: Record<string, string[]> | null;
  foto_url: string | null;
}

/**
 * Mapping from custom_options category keys to ficha_categorias slugs.
 * Laser uses a single shared category in ficha but 3 separate in custom_options.
 */
const CATEGORY_MAP: Record<string, string> = {
  'bordado_cano': 'bordado_cano',
  'bordado_gaspea': 'bordado_gaspea',
  'bordado_taloneira': 'bordado_taloneira',
  'laser_cano': 'laser_cano',
  'laser_gaspea': 'laser_gaspea',
  'laser_taloneira': 'laser_taloneira',
  'couro_cano': 'couro_cano',
  'couro_gaspea': 'couro_gaspea',
  'couro_taloneira': 'couro_taloneira',
  'recorte_cano': 'recorte_cano',
  'recorte_gaspea': 'recorte_gaspea',
  'recorte_taloneira': 'recorte_taloneira',
  'solado': 'solado',
  'cor_sola': 'cor_sola',
  'cor_vira': 'cor_vira',
  'formato_bico': 'formato_bico',
  'cor_vivo': 'cor_vivo',
  'vies_ponta_cano': 'vies_ponta_cano',
};

export function useFichaVariacoesLookup() {
  const { data: items = [], isLoading: loading } = useQuery({
    queryKey: ['ficha_variacoes_lookup'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ficha_variacoes')
        .select('nome, preco_adicional, campo_id, relacionamento, foto_url, ficha_campos!inner(slug)')
        .eq('ativo', true);
      if (error) {
        console.error('Error fetching ficha_variacoes:', error);
        return [] as FichaVariacaoItem[];
      }
      return (data || []).map((d: any) => ({
        nome: d.nome,
        preco_adicional: Number(d.preco_adicional) || 0,
        categoria_slug: d.ficha_campos?.slug || '',
        relacionamento: d.relacionamento || null,
        foto_url: d.foto_url || null,
      }));
    },
    staleTime: 30_000,
  });

  const getByCustomCategory = useCallback((customCat: string): { label: string; preco: number; foto_url: string | null }[] => {
    const fichaSlug = CATEGORY_MAP[customCat];
    if (!fichaSlug) return [];
    return items
      .filter(i => i.categoria_slug === fichaSlug)
      .map(i => ({ label: i.nome, preco: i.preco_adicional, foto_url: i.foto_url }));
  }, [items]);

  const findFichaPrice = useCallback((itemName: string, customCat: string): number | undefined => {
    const fichaSlug = CATEGORY_MAP[customCat];
    if (!fichaSlug) return undefined;
    // Prefer a variação SEM relacionamento (preço "geral"), evitando pegar
    // uma variação contextual de mesmo nome com preço diferente.
    const unscoped = items.find(i => i.categoria_slug === fichaSlug && i.nome === itemName && !i.relacionamento);
    if (unscoped) return unscoped.preco_adicional;
    const any = items.find(i => i.categoria_slug === fichaSlug && i.nome === itemName);
    return any ? any.preco_adicional : undefined;
  }, [items]);

  const norm = (v: string) => (v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

  const findFichaPriceContextual = useCallback(
    (itemName: string, customCat: string, selections: Record<string, string> = {}): number | undefined => {
      const fichaSlug = CATEGORY_MAP[customCat];
      if (!fichaSlug || !itemName) return undefined;

      const contextual = items.filter(i => {
        if (i.categoria_slug !== fichaSlug || norm(i.nome) !== norm(itemName) || !i.relacionamento) return false;
        const rels = Object.entries(i.relacionamento).filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
        if (rels.length === 0) return false;
        return rels.every(([slug, allowed]) => {
          const sel = selections[slug];
          return !!sel && (allowed as string[]).some(v => norm(v) === norm(sel));
        });
      });
      if (contextual.length > 0) {
        contextual.sort((a, b) => Object.keys(b.relacionamento || {}).length - Object.keys(a.relacionamento || {}).length);
        return contextual[0].preco_adicional;
      }

      const unscoped = items.find(i => i.categoria_slug === fichaSlug && norm(i.nome) === norm(itemName) && !i.relacionamento);
      return unscoped ? unscoped.preco_adicional : undefined;
    },
    [items],
  );

  const findFoto = useCallback((itemName: string, customCat: string): string | null => {
    const fichaSlug = CATEGORY_MAP[customCat];
    if (!fichaSlug) return null;
    const found = items.find(i => i.categoria_slug === fichaSlug && i.nome === itemName);
    return found?.foto_url || null;
  }, [items]);

  const findFotoByName = useCallback((itemName: string): string | null => {
    if (!itemName) return null;
    const found = items.find(i => i.nome === itemName && i.foto_url);
    return found?.foto_url || null;
  }, [items]);

  return { items, loading, getByCustomCategory, findFichaPrice, findFichaPriceContextual, findFoto, findFotoByName };
}


