ALTER TABLE public.estoque_emprestimos
  ADD COLUMN IF NOT EXISTS numero_pedido text,
  ADD COLUMN IF NOT EXISTS relatorio_saida_em timestamptz,
  ADD COLUMN IF NOT EXISTS relatorio_devolucao_em timestamptz;
CREATE INDEX IF NOT EXISTS idx_emprestimos_numero ON public.estoque_emprestimos(numero_pedido);

CREATE OR REPLACE FUNCTION public.next_emprestimo_numero()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF NOT public.is_any_admin(auth.uid()) THEN RAISE EXCEPTION 'SEM_PERMISSAO'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('emprestimo_numero'));
  SELECT COALESCE(MAX(substring(numero_pedido from 'EMPRESTADO(\d+)')::int), 0) + 1 INTO n
    FROM public.estoque_emprestimos WHERE numero_pedido LIKE 'EMPRESTADO%';
  RETURN 'EMPRESTADO' || lpad(n::text, 2, '0');
END; $$;
REVOKE EXECUTE ON FUNCTION public.next_emprestimo_numero() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.next_emprestimo_numero() TO authenticated;