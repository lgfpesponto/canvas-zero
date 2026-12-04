ALTER POLICY nfe_transp_select ON public.nfe_transportadoras USING ((select public.has_nfe_access((select auth.uid()))));
ALTER POLICY nfe_transp_insert ON public.nfe_transportadoras WITH CHECK ((select public.has_nfe_access((select auth.uid()))));
ALTER POLICY nfe_transp_update ON public.nfe_transportadoras USING ((select public.has_nfe_access((select auth.uid())))) WITH CHECK ((select public.has_nfe_access((select auth.uid()))));
ALTER POLICY nfe_transp_delete ON public.nfe_transportadoras USING ((select public.has_role((select auth.uid()), 'admin_master'::public.app_role)));