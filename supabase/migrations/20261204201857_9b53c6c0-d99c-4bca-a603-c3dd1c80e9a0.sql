CREATE OR REPLACE FUNCTION public.montagem_baixas_periodo(_de date, _ate date)
RETURNS TABLE(id uuid, numero text, modelo text, quantidade integer, data_baixa text, erro_montagem boolean, conserto_1pe boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'montagem') OR public.has_role(auth.uid(), 'admin_master')) THEN
    RAISE EXCEPTION 'Sem permissão para esta operação';
  END IF;
  RETURN QUERY
  WITH cand AS (
    SELECT DISTINCT sc.order_id FROM public.order_status_changes sc
    WHERE sc.status = 'Baixa Montagem' AND sc.changed_on BETWEEN _de AND _ate
  ), ev AS (
    SELECT o.id AS oid, h.ord, h.e->>'local' AS loc, COALESCE(h.e->>'descricao','') AS des,
           public.parse_historico_date(h.e->>'data') AS dia
    FROM cand c JOIN public.orders o ON o.id = c.order_id
    CROSS JOIN LATERAL jsonb_array_elements(COALESCE(o.historico,'[]'::jsonb)) WITH ORDINALITY h(e, ord)
    WHERE h.e->>'local' IN ('Baixa Montagem','Montagem','Montagem Ailton')
  ), baixas AS (
    SELECT b.*,
      (SELECT r.des FROM ev r WHERE r.oid = b.oid AND r.ord > b.ord AND r.loc IN ('Montagem','Montagem Ailton') ORDER BY r.ord LIMIT 1) AS retorno
    FROM ev b WHERE b.loc = 'Baixa Montagem'
  )
  SELECT o.id, o.numero::text, COALESCE(o.modelo,'')::text, COALESCE(o.quantidade,1)::integer,
         to_char(b.dia,'YYYY-MM-DD'),
         b.des ILIKE '%ERRO MONTAGEM%',
         b.des ILIKE '%CONSERTO 1 P%'
  FROM baixas b JOIN public.orders o ON o.id = b.oid
  WHERE b.dia BETWEEN _de AND _ate
    AND (b.retorno IS NULL OR b.retorno ILIKE 'ERRO MONTAGEM%' OR b.retorno ILIKE 'CONSERTO 1 P%')
  ORDER BY b.dia, o.numero, b.ord;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.montagem_baixas_periodo(date, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.montagem_baixas_periodo(date, date) TO authenticated, service_role;