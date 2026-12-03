CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;
REVOKE EXECUTE ON FUNCTION public.has_any_role(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid) TO authenticated, service_role;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('custom_options','Anyone authenticated can view'),
    ('estoque_desconto_produtos','Public can read desconto produtos'),
    ('estoque_descontos','Authenticated can read all descontos'),
    ('estoque_emprestimos','emprestimos_read_all'),
    ('estoque_produtos','estoque_produtos read all auth'),
    ('extra_produtos','extra_produtos_read_all'),
    ('extra_produtos_versoes','Autenticados leem histórico de extras'),
    ('ficha_campos','Authenticated can view ficha_campos'),
    ('ficha_categorias','Authenticated can view ficha_categorias'),
    ('ficha_tipos','Authenticated can view ficha_tipos'),
    ('ficha_variacoes','Authenticated can view ficha_variacoes'),
    ('ficha_versoes','ficha_versoes read authenticated'),
    ('ficha_workflow','Authenticated can view ficha_workflow'),
    ('gravata_stock','Authenticated can view stock'),
    ('regata_stock','Authenticated can view regata_stock'),
    ('revendedor_saldo_visibilidade','Autenticados podem ler visibilidade'),
    ('status_etapas','Authenticated can view status_etapas'),
    ('system_announcements','Autenticados leem avisos'),
    ('system_counters','Autenticados leem system_counters'),
    ('system_flags','Autenticados leem system_flags')
  ) AS t(tbl, pol)
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.pol, r.tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT public.has_any_role((SELECT auth.uid()))))', r.pol, r.tbl);
  END LOOP;
END $$;