import { useSyncExternalStore } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  setDiasNaoUteis, subscribeDiasNaoUteis, getDiasNaoUteisVersao,
  type DiaNaoUtilRegra,
} from '@/lib/holidays';

const KEY = ['dias-nao-uteis'];

/** Carrega os dias não úteis do banco e entrega ao cálculo de prazo. */
export function useDiasNaoUteis() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('dias_nao_uteis')
        .select('id, tipo, data_inicio, data_fim, motivo, nome_aviso, etapas')
        .order('data_inicio', { ascending: true });
      if (error) throw error;
      const list = (data || []) as DiaNaoUtilRegra[];
      setDiasNaoUteis(list);
      return list;
    },
    staleTime: 5 * 60_000,
  });
}

/** Re-renderiza quem mostra prazo quando as regras de dias não úteis mudam. */
export function useDiasNaoUteisVersao(): number {
  return useSyncExternalStore(subscribeDiasNaoUteis, getDiasNaoUteisVersao, getDiasNaoUteisVersao);
}

export function useSalvarDiaNaoUtil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (r: Omit<DiaNaoUtilRegra, 'id'> & { id?: string }) => {
      const etapas = r.etapas && r.etapas.length > 0 ? r.etapas : null;
      if (r.id) {
        const { error } = await supabase.from('dias_nao_uteis')
          .update({ data_inicio: r.data_inicio, data_fim: r.data_fim, motivo: r.motivo, nome_aviso: r.nome_aviso?.trim() || '', etapas, updated_at: new Date().toISOString() })
          .eq('id', r.id);
        if (error) throw error;
        return;
      }
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('dias_nao_uteis').insert({
        tipo: r.tipo, data_inicio: r.data_inicio, data_fim: r.data_fim, motivo: r.motivo, nome_aviso: r.nome_aviso?.trim() || '', etapas,
        created_by: u.user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRemoverDiaNaoUtil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('dias_nao_uteis').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissão para remover.');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
