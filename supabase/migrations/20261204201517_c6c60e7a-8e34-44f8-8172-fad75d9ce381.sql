CREATE OR REPLACE FUNCTION public.montagem_baixas_periodo(_de date, _ate date)
RETURNS TABLE(id uuid, numero text, modelo text, quantidade integer, data_baixa text, erro_montagem boolean, conserto_1pe boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'montagem') OR public.has_role(auth.uid(), 'admin_master')) THEN
    RAISE EXCEPTION 'Sem permissão para esta operação';
  END IF;
  RETURN QUERY
  SELECT o.id, o.numero::text, COALESCE(o.modelo,'')::text, COALESCE(o.quantidade,1)::integer,
         to_char(c.dia,'YYYY-MM-DD'),
         COALESCE((o.extra_detalhes->>'montagem_erro')::boolean, false),
         COALESCE(o.extra_detalhes->>'montagem_conserto_1pe','false') = 'true'
  FROM (SELECT DISTINCT ON (sc.order_id, sc.changed_on) sc.order_id, sc.changed_on AS dia
        FROM public.order_status_changes sc
        WHERE sc.status = 'Baixa Montagem' AND sc.changed_on BETWEEN _de AND _ate) c
  JOIN public.orders o ON o.id = c.order_id
  ORDER BY c.dia, o.numero;
END;
$$;
GRANT EXECUTE ON FUNCTION public.montagem_baixas_periodo(date, date) TO authenticated, service_role;