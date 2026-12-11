CREATE TABLE public.dias_nao_uteis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL DEFAULT 'nao_util',
  data_inicio date NOT NULL,
  data_fim date NOT NULL,
  motivo text NOT NULL DEFAULT '',
  etapas text[],
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dias_nao_uteis_tipo_chk CHECK (tipo IN ('nao_util','feriado_removido')),
  CONSTRAINT dias_nao_uteis_periodo_chk CHECK (data_fim >= data_inicio)
);
CREATE INDEX dias_nao_uteis_periodo_idx ON public.dias_nao_uteis (data_inicio, data_fim);

GRANT SELECT ON public.dias_nao_uteis TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dias_nao_uteis TO authenticated;
GRANT ALL ON public.dias_nao_uteis TO service_role;

ALTER TABLE public.dias_nao_uteis ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Todos leem dias nao uteis" ON public.dias_nao_uteis
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins criam dias nao uteis" ON public.dias_nao_uteis
  FOR INSERT TO authenticated WITH CHECK (public.is_any_admin(auth.uid()));
CREATE POLICY "Admins alteram dias nao uteis" ON public.dias_nao_uteis
  FOR UPDATE TO authenticated USING (public.is_any_admin(auth.uid())) WITH CHECK (public.is_any_admin(auth.uid()));
CREATE POLICY "Admin master remove dias nao uteis" ON public.dias_nao_uteis
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin_master'::public.app_role));