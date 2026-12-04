-- Resumo de baixas de montagem por período (semana/mês) para o portal Montagem.
-- SECURITY DEFINER: a montagem só enxerga pedidos que AINDA estão em montagem via RLS;
-- aqui devolvemos apenas campos mínimos dos pedidos baixados no período.
CREATE OR REPLACE FUNCTION public.montagem_baixas_periodo(_de date, _ate date)
RETURNS TABLE(id uuid, numero text, modelo text, quantidade integer, data_baixa date, erro_montagem boolean, conserto_1pe boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text IN ('montagem','admin_master')) THEN
    RAISE EXCEPTION 'Sem permissão para esta operação';
  END IF;
  RETURN QUERY
  SELECT o.id, o.numero, COALESCE(o.modelo, '')::text, COALESCE(o.quantidade, 1)::integer,
         max(c.changed_on)::date,
         COALESCE((o.extra_detalhes->>'montagem_erro')::boolean, false),
         COALESCE((o.extra_detalhes->>'montagem_conserto_1pe')::boolean, false)
    FROM public.order_status_changes c
    JOIN public.orders o ON o.id = c.order_id
   WHERE c.status = 'Baixa Montagem' AND c.changed_on BETWEEN _de AND _ate AND o.status <> 'Cancelado'
   GROUP BY o.id
   ORDER BY max(c.changed_on), o.numero;
END;
$fn$;
REVOKE ALL ON FUNCTION public.montagem_baixas_periodo(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.montagem_baixas_periodo(date, date) TO authenticated;
