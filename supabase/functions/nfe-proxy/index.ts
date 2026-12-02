// Encaminha ações de NF-e (autorizar, evento, status) ao proxy Node externo,
// que assina o XML com o certificado A1 e fala com a SEFAZ.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.object({
  acao: z.enum(["autorizar", "evento", "status", "distribuicao-dfe", "manifestacao"]),
  payload: z.record(z.unknown()).default({}),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Não autenticado" }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: u } = await sb.auth.getUser(auth.replace("Bearer ", ""));
    if (!u?.user) return json({ error: "Não autenticado" }, 401);
    const { data: ok } = await sb.rpc("has_nfe_access", { _user_id: u.user.id });
    if (!ok) return json({ error: "Sem permissão para NF-e" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { acao, payload } = parsed.data;

    const url = Deno.env.get("NFE_PROXY_URL");
    const token = Deno.env.get("NFE_PROXY_TOKEN");
    if (!url || !token) return json({ error: "Proxy NF-e ainda não configurado" }, 412);
    const pfxRaw = (Deno.env.get("NFE_CERT_PFX_BASE64") ?? "").replace(/^data:[^,]*,/, "").replace(/\s+/g, "");
    if (!pfxRaw) return json({ error: "Certificado digital ainda não configurado" }, 412);
    const senha = Deno.env.get("NFE_CERT_SENHA") ?? "";
    // Certificados antigos (RC2/3DES) são recusados pelo OpenSSL 3 do proxy:
    // regrava o PFX com criptografia moderna (AES-256) antes de enviar.
    let pfx = pfxRaw;
    let keyPem = "";
    let certPem = "";
    try {
      const forge = (await import("npm:node-forge@1.3.1")).default;
      const der = forge.util.decode64(pfxRaw);
      const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), senha);
      const certs: any[] = [];
      let key: any = null;
      for (const sc of p12.safeContents) for (const bag of sc.safeBags) {
        if (bag.cert) certs.push(bag.cert);
        if (bag.key) key = bag.key;
      }
      if (!key || !certs.length) return json({ error: "Certificado inválido: chave ou certificado ausente no arquivo" }, 422);
      // Certificado do emitente = o que corresponde à chave privada (o arquivo pode trazer a cadeia).
      const leaf = certs.find((c) => c.publicKey?.n && key.n && c.publicKey.n.equals(key.n)) ?? certs[0];
      keyPem = forge.pki.privateKeyToPem(key);
      certPem = forge.pki.certificateToPem(leaf);
      const novo = forge.pkcs12.toPkcs12Asn1(key, certs, senha, { algorithm: "aes256", generateLocalKeyId: true, friendlyName: "nfe" });
      pfx = forge.util.encode64(forge.asn1.toDer(novo).getBytes());
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      const senhaErrada = /mac|password|invalid/i.test(m);
      return json({ error: senhaErrada ? "Senha do certificado incorreta ou arquivo corrompido" : "Não foi possível ler o certificado digital", detalhe: m }, 422);
    }

    // Apesar do nome, o campo xmlAssinado recebe o XML LIMPO (sem <Signature>):
    // o proxy externo assina e embrulha no <enviNFe>. Não assinar aqui (evita assinatura dupla / rejeição 225).
    let extra: Record<string, unknown> = {};
    if (acao === "autorizar") {
      const xml = String((payload as any).xmlAssinado ?? (payload as any).xml ?? "")
        .replace(/<\?xml[^>]*\?>/g, "").replace(/<Signature[\s\S]*?<\/Signature>/g, "").trim();
      if (!xml) return json({ error: "XML da nota não informado" }, 400);
      extra = { xmlAssinado: xml };
      void assinarNfe; void keyPem; void certPem;
    }

    const { data: cfg } = await sb.from("nfe_config").select("id, ambiente, uf, dfe_ult_nsu").order("created_at").limit(1).maybeSingle();

    if (acao === "distribuicao-dfe" || acao === "manifestacao") {
      return await dfe(acao, payload as Record<string, unknown>, { sb, url, token, pfx, senha, cfg });
    }

    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 55000);
    const res = await fetch(`${url.replace(/\/$/, "")}/${acao}`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        pfxBase64: pfx,
        senhaCertificado: senha,
        ambiente: cfg?.ambiente ?? 2,
        uf: cfg?.uf ?? "SP",
        ...payload,
        ...extra,
      }),
    }).finally(() => clearTimeout(t));
    const text = await res.text();
    let body: unknown;
    try { body = JSON.parse(text); } catch { body = { raw: text }; }
    console.log(`nfe-proxy ${acao} -> ${res.status}`);
    // Devolve o XML assinado enviado, para ficar gravado na nota e permitir conferir rejeições de schema.
    if (acao === "autorizar" && body && typeof body === "object" && extra.xmlAssinado) {
      const b = body as Record<string, unknown>;
      if (!b.xml) b.xml = extra.xmlAssinado;
      if (String(b.cStat ?? "") === "225") console.log("xml 225:", String(extra.xmlAssinado).slice(0, 6000));
    }
    return json(body, res.status);
  } catch (e) {
    const msg = e instanceof Error ? (e.name === "AbortError" ? "Proxy NF-e não respondeu a tempo" : e.message) : "Erro";
    return json({ error: msg }, 502);
  }
});

async function assinarNfe(xml: string, keyPem: string, certPem: string): Promise<string> {
  const { SignedXml } = await import("npm:xml-crypto@6.0.1");
  const limpo = xml.replace(/^\s*<\?xml[^>]*\?>\s*/, "");
  const xpath = "//*[local-name(.)='infNFe']";
  const sig = new SignedXml({
    privateKey: keyPem,
    publicCert: certPem,
    signatureAlgorithm: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
  });
  sig.addReference({
    xpath,
    transforms: [
      "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
      "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    ],
    digestAlgorithm: "http://www.w3.org/2000/09/xmldsig#sha1",
  });
  sig.computeSignature(limpo, { location: { reference: xpath, action: "after" } });
  return sig.getSignedXml();
}

// ---------- Notas de compra (DF-e) ----------
const CNPJ_DEST = "02139487000113";
const tag = (x: string, t: string) => x.match(new RegExp(`<(?:\\w+:)?${t}[^>]*>([\\s\\S]*?)</(?:\\w+:)?${t}>`))?.[1]?.trim() ?? null;

async function gunzipB64(b64: string): Promise<string> {
  const bin = Uint8Array.from(atob(b64.replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"));
  return await new Response(stream).text();
}

async function postProxy(url: string, token: string, rota: string, body: unknown) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 55000);
  const res = await fetch(`${url.replace(/\/$/, "")}/${rota}`, {
    method: "POST", signal: ctrl.signal,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).finally(() => clearTimeout(t));
  const text = await res.text();
  let b: any; try { b = JSON.parse(text); } catch { b = { raw: text.slice(0, 2000) }; }
  console.log(`nfe-proxy ${rota} -> ${res.status} cStat=${b?.cStat ?? "?"}`);
  return { status: res.status, body: b };
}

async function dfe(acao: string, payload: Record<string, unknown>, c: any) {
  const ambiente = c.cfg?.ambiente ?? 2;
  if (acao === "distribuicao-dfe") {
    const ch = payload.chNFeConsulta ? String(payload.chNFeConsulta).replace(/\D/g, "") : "";
    const ultNSU = String(c.cfg?.dfe_ult_nsu ?? "0").padStart(15, "0");
    const req: Record<string, unknown> = { pfxBase64: c.pfx, senhaCertificado: c.senha, ambiente, cnpj: CNPJ_DEST, cUFAutor: "35" };
    if (ch) req.chNFeConsulta = ch; else req.ultNSU = ultNSU;
    const { status, body } = await postProxy(c.url, c.token, "distribuicao-dfe", req);
    if (status >= 400) return json({ error: body?.error ?? body?.xMotivo ?? "Falha no proxy", ...body }, status);
    const bruto = String(body.xmlBruto ?? body.xml ?? "");
    const cStat = String(body.cStat ?? tag(bruto, "cStat") ?? "");
    const xMotivo = String(body.xMotivo ?? tag(bruto, "xMotivo") ?? "");
    const novoUlt = String(body.ultNSU ?? tag(bruto, "ultNSU") ?? "");
    const maxNSU = String(body.maxNSU ?? tag(bruto, "maxNSU") ?? "");
    let resumos = 0, completos = 0;
    const docs = [...bruto.matchAll(/<docZip([^>]*)>([\s\S]*?)<\/docZip>/g)];
    for (const d of docs) {
      const nsu = d[1].match(/NSU="(\d+)"/)?.[1] ?? null;
      const schema = d[1].match(/schema="([^"]+)"/)?.[1] ?? "";
      let xml = ""; try { xml = await gunzipB64(d[2]); } catch { continue; }
      if (schema.startsWith("resNFe")) {
        const chave = tag(xml, "chNFe"); if (!chave) continue;
        await c.sb.from("nfe_dfe_recebidos").upsert({
          chave_acesso: chave, nsu, cnpj_emitente: tag(xml, "CNPJ") ?? tag(xml, "CPF"), nome_emitente: tag(xml, "xNome"),
          ie_emitente: tag(xml, "IE"), data_emissao: tag(xml, "dhEmi"), valor_total: Number(tag(xml, "vNF") ?? 0),
          situacao_nfe: tag(xml, "cSitNFe"), resumo_xml: xml, ambiente,
        }, { onConflict: "chave_acesso" });
        resumos++;
      } else if (schema.startsWith("procNFe")) {
        const chave = xml.match(/Id="NFe(\d{44})"/)?.[1] ?? tag(xml, "chNFe"); if (!chave) continue;
        const emit = tag(xml, "emit") ?? "";
        await c.sb.from("nfe_dfe_recebidos").upsert({
          chave_acesso: chave, nsu, cnpj_emitente: tag(emit, "CNPJ") ?? tag(emit, "CPF"), nome_emitente: tag(emit, "xNome"),
          ie_emitente: tag(emit, "IE"), data_emissao: tag(xml, "dhEmi"), valor_total: Number(tag(tag(xml, "ICMSTot") ?? "", "vNF") ?? 0),
          xml_completo: xml, ambiente,
        }, { onConflict: "chave_acesso" });
        completos++;
      }
    }
    if (!ch && novoUlt && c.cfg?.id) {
      await c.sb.from("nfe_config").update({ dfe_ult_nsu: novoUlt, dfe_ultima_consulta: new Date().toISOString() }).eq("id", c.cfg.id);
    }
    return json({ cStat, xMotivo, ultNSU: novoUlt, maxNSU, resumos, completos });
  }

  // manifestacao: Ciência da Operação (o proxy assina)
  const chNFe = String(payload.chNFe ?? "").replace(/\D/g, "");
  if (chNFe.length !== 44) return json({ error: "Chave de acesso inválida" }, 400);
  const tp = "210210";
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
  const dhEvento = p.replace(" ", "T") + "-03:00";
  const xmlEvento = `<envEvento versao="1.00" xmlns="http://www.portalfiscal.inf.br/nfe"><idLote>1</idLote><evento versao="1.00"><infEvento Id="ID${tp}${chNFe}01"><cOrgao>91</cOrgao><tpAmb>${ambiente}</tpAmb><CNPJ>${CNPJ_DEST}</CNPJ><chNFe>${chNFe}</chNFe><dhEvento>${dhEvento}</dhEvento><tpEvento>${tp}</tpEvento><nSeqEvento>1</nSeqEvento><verEvento>1.00</verEvento><detEvento versao="1.00"><descEvento>Ciencia da Operacao</descEvento></detEvento></infEvento></evento></envEvento>`;
  const { status, body } = await postProxy(c.url, c.token, "manifestacao", { xmlEventoAssinado: xmlEvento, pfxBase64: c.pfx, senhaCertificado: c.senha, ambiente });
  if (status >= 400) return json({ error: body?.error ?? body?.xMotivo ?? "Falha no proxy", ...body }, status);
  const bruto = String(body.xmlBruto ?? body.xml ?? "");
  // cStat do evento (dentro de retEvento) tem prioridade sobre o do lote (128)
  const ret = tag(bruto, "retEvento") ?? "";
  const cStat = String(tag(ret, "cStat") ?? body.cStat ?? tag(bruto, "cStat") ?? "");
  const xMotivo = String(tag(ret, "xMotivo") ?? body.xMotivo ?? tag(bruto, "xMotivo") ?? "");
  const ok = cStat === "135" || cStat === "136" || cStat === "573";
  await c.sb.from("nfe_dfe_recebidos").update({
    manifestacao: ok ? "ciencia" : "sem_manifestacao",
    data_manifestacao: ok ? new Date().toISOString() : null,
    manifestacao_retorno: `${cStat} - ${xMotivo}`,
  }).eq("chave_acesso", chNFe);
  return json({ ok, cStat, xMotivo });
}
