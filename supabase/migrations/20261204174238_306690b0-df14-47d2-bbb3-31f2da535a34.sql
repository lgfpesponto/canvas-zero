CREATE TABLE public.nfe_transportadoras (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 razao text NOT NULL,
 cnpj text NOT NULL UNIQUE,
 ie text NOT NULL DEFAULT '',
 endereco text NOT NULL DEFAULT '',
 municipio text NOT NULL DEFAULT '',
 uf text NOT NULL DEFAULT '',
 placa text NOT NULL DEFAULT '',
 "ufPlaca" text NOT NULL DEFAULT '',
 rntc text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nfe_transportadoras TO authenticated;
GRANT ALL ON public.nfe_transportadoras TO service_role;
ALTER TABLE public.nfe_transportadoras ENABLE ROW LEVEL SECURITY;
CREATE POLICY nfe_transp_select ON public.nfe_transportadoras FOR SELECT TO authenticated USING (public.has_nfe_access(auth.uid()));
CREATE POLICY nfe_transp_insert ON public.nfe_transportadoras FOR INSERT TO authenticated WITH CHECK (public.has_nfe_access(auth.uid()));
CREATE POLICY nfe_transp_update ON public.nfe_transportadoras FOR UPDATE TO authenticated USING (public.has_nfe_access(auth.uid())) WITH CHECK (public.has_nfe_access(auth.uid()));
CREATE POLICY nfe_transp_delete ON public.nfe_transportadoras FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin_master'::public.app_role));
CREATE TRIGGER nfe_transp_updated BEFORE UPDATE ON public.nfe_transportadoras FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();