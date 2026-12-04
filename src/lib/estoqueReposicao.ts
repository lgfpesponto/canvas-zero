import { supabase } from '@/integrations/supabase/client';
import { normalizarNomeEstoque, type ProdutoReposicao } from './estoqueGrade';

export async function buscarReposicaoEstoque(nome: string, produtoId?: string, sku?: string): Promise<ProdutoReposicao[]> {
  let nomeBusca = nome.trim();
  if (produtoId || sku) {
    let query = supabase.from('estoque_produtos').select('nome');
    query = produtoId ? query.eq('id', produtoId) : query.eq('sku_base', sku || '');
    const { data, error } = await query.limit(1).maybeSingle();
    if (error) throw error;
    if (data) nomeBusca = data.nome;
  }
  if (!nomeBusca) return [];
  const { data, error } = await supabase.from('estoque_produtos')
    .select('id, nome, sku_base, tamanho, foto_url, ficha_snapshot')
    .ilike('nome', nomeBusca.replace(/[\\%_]/g, '\\$&')).order('tamanho').limit(1000);
  if (error) throw error;
  return (data || []).filter(p => normalizarNomeEstoque(p.nome) === normalizarNomeEstoque(nomeBusca)) as ProdutoReposicao[];
}