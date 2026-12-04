CREATE OR REPLACE FUNCTION public.montagem_baixas_periodo(_de date, _ate date)
RETURNS TABLE(id uuid, numero text, modelo text, quantidade integer, data_baixa text, erro_montagem boolean, conserto_1pe boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'montagem') OR public.has_role(auth.uid(), 'admin_master')) THEN
    RAISE EXCEPTION 'Sem permissão para esta operação';
  END IF;
  RETURN QUERY
  WITH ult AS (
    SELECT DISTINCT ON (sc.order_id) sc.order_id, sc.changed_on AS dia, COALESCE(sc.changed_hora,'') AS hora
    FROM public.order_status_changes sc
    WHERE sc.status = 'Baixa Montagem'
    ORDER BY sc.order_id, sc.changed_on DESC, COALESCE(sc.changed_hora,'') DESC
  )
  SELECT o.id, o.numero::text, COALESCE(o.modelo,'')::text, COALESCE(o.quantidade,1)::integer,
         to_char(u.dia,'YYYY-MM-DD'),
         COALESCE((o.extra_detalhes->>'montagem_erro')::boolean, false),
         COALESCE(o.extra_detalhes->>'montagem_conserto_1pe','false') = 'true'
  FROM ult u
  JOIN public.orders o ON o.id = u.order_id
  WHERE u.dia BETWEEN _de AND _ate
    AND o.status NOT IN ('Montagem','Montagem Ailton')
    AND NOT EXISTS (
      SELECT 1 FROM public.order_status_changes v
      WHERE v.order_id = u.order_id AND v.status IN ('Montagem','Montagem Ailton')
        AND (v.changed_on > u.dia OR (v.changed_on = u.dia AND COALESCE(v.changed_hora,'') > u.hora))
    )
  ORDER BY u.dia, o.numero;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.montagem_baixas_periodo(date, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.montagem_baixas_periodo(date, date) TO authenticated, service_role;