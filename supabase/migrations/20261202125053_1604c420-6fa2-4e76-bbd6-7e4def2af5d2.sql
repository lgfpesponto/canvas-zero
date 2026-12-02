ALTER TABLE public.nfe_config ADD COLUMN IF NOT EXISTS dfe_ult_nsu text NOT NULL DEFAULT '0';
ALTER TABLE public.nfe_config ADD COLUMN IF NOT EXISTS dfe_ultima_consulta timestamptz;

CREATE TABLE public.nfe_dfe_recebidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave_acesso text NOT NULL UNIQUE,
  nsu text,
  cnpj_emitente text,
  nome_emitente text,
  ie_emitente text,
  data_emissao timestamptz,
  valor_total numeric,
  situacao_nfe text,
  manifestacao text NOT NULL DEFAULT 'sem_manifestacao',
  data_manifestacao timestamptz,
  manifestacao_retorno text,
  resumo_xml text,
  xml_completo text,
  ambiente integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.nfe_dfe_recebidos TO authenticated;
GRANT ALL ON public.nfe_dfe_recebidos TO service_role;
ALTER TABLE public.nfe_dfe_recebidos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dfe sel" ON public.nfe_dfe_recebidos FOR SELECT TO authenticated USING (public.has_nfe_access(auth.uid()));
CREATE POLICY "dfe ins" ON public.nfe_dfe_recebidos FOR INSERT TO authenticated WITH CHECK (public.has_nfe_access(auth.uid()));
CREATE POLICY "dfe upd" ON public.nfe_dfe_recebidos FOR UPDATE TO authenticated USING (public.has_nfe_access(auth.uid())) WITH CHECK (public.has_nfe_access(auth.uid()));
CREATE TRIGGER nfe_dfe_recebidos_updated BEFORE UPDATE ON public.nfe_dfe_recebidos FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();