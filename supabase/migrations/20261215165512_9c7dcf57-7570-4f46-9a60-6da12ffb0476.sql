CREATE OR REPLACE FUNCTION public.get_sales_chart_vendedor(start_date date, end_date date, bucket_mode text DEFAULT 'mes', products text[] DEFAULT NULL)
RETURNS TABLE(bucket_date date, bucket_end date, series text, vendas bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  meu_nome text;
BEGIN
  SELECT p.nome_completo INTO meu_nome FROM public.profiles p WHERE p.id = auth.uid();
  IF meu_nome IS NULL OR btrim(meu_nome) = '' THEN
    RAISE EXCEPTION 'Usuário não identificado' USING ERRCODE = '42501';
  END IF;
  IF start_date IS NULL OR end_date IS NULL OR end_date < start_date OR bucket_mode NOT IN ('dia_semana', 'mes', 'ano') THEN
    RAISE EXCEPTION 'Período ou agrupamento inválido';
  END IF;
  RETURN QUERY
  WITH filtered AS MATERIALIZED (
    SELECT o.data_criacao::date AS dt, o.quantidade AS qty
    FROM public.orders o
    WHERE o.vendedor = meu_nome
      AND o.data_criacao >= to_char(start_date, 'YYYY-MM-DD')
      AND o.data_criacao <= to_char(end_date, 'YYYY-MM-DD')
      AND o.status <> 'Cancelado'
      AND NOT EXISTS (SELECT 1 FROM unnest(ARRAY['TROCA', 'REFAZENDO', 'ERRO', 'INFLUENCER']) p WHERE upper(o.numero) LIKE p || '%')
      AND (products IS NULL OR CASE WHEN o.tipo_extra IS NULL THEN 'bota' ELSE o.tipo_extra END = ANY(products))
  ), buckets AS (
    SELECT greatest(g.dt::date, start_date) AS first_day,
      least((g.dt + CASE bucket_mode WHEN 'mes' THEN interval '1 month' ELSE interval '1 year' END - interval '1 day')::date, end_date) AS last_day,
      bucket_mode AS serie
    FROM generate_series(date_trunc(CASE bucket_mode WHEN 'mes' THEN 'month' ELSE 'year' END, start_date::timestamp), end_date::timestamp,
      CASE bucket_mode WHEN 'mes' THEN interval '1 month' ELSE interval '1 year' END) g(dt)
    WHERE bucket_mode <> 'dia_semana'
    UNION ALL
    SELECT g.dt::date, g.dt::date, 'dia'::text
    FROM generate_series(start_date::timestamp, end_date::timestamp, interval '1 day') g(dt)
    WHERE bucket_mode = 'dia_semana'
    UNION ALL
    SELECT greatest(g.dt::date, start_date), least(g.dt::date + 6, end_date), 'semana'::text
    FROM generate_series((date_trunc('week', start_date::timestamp + interval '1 day') - interval '1 day'), end_date::timestamp, interval '7 days') g(dt)
    WHERE bucket_mode = 'dia_semana'
  )
  SELECT b.first_day, b.last_day, b.serie, coalesce(sum(f.qty), 0)::bigint
  FROM buckets b LEFT JOIN filtered f ON f.dt BETWEEN b.first_day AND b.last_day
  GROUP BY b.first_day, b.last_day, b.serie
  ORDER BY b.first_day, b.serie;
END;
$$;
REVOKE ALL ON FUNCTION public.get_sales_chart_vendedor(date, date, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_sales_chart_vendedor(date, date, text, text[]) TO authenticated, service_role;