// Busca os números dos anúncios no Meta a cada 5 min e grava /out/data.json.
// O token vem da variável META_TOKEN (configurada na Hostinger) e nunca é gravado nem logado.
import { writeFile, rename, readFile } from "node:fs/promises";

const TOKEN = process.env.META_TOKEN || "";
const CONTA = process.env.META_AD_ACCOUNT || "act_1004945015993237";
const CAMPANHAS = (process.env.META_CAMPAIGNS || "120256207551440230,120256207552080230").split(",");
const VERSAO = process.env.META_API_VERSION || "v23.0";
const INTERVALO_MS = 5 * 60 * 1000;
const SAIDA = process.env.PAINEL_OUT || "/out/data.json";

const TESTE = { V1: "Teste A", V2: "Teste A", V5: "Teste A", V3: "Teste B", V4: "Teste B" };
const ENTREGA = {
  ACTIVE: "Rodando", IN_PROCESS: "Em análise", PENDING_REVIEW: "Em análise",
  PAUSED: "Pausado", ADSET_PAUSED: "Pausado", CAMPAIGN_PAUSED: "Pausado",
  DISAPPROVED: "Reprovado", WITH_ISSUES: "Com problema", PENDING_BILLING_INFO: "Pagamento pendente",
};

function acao(actions, tipos) {
  for (const t of tipos) {
    const a = (actions || []).find((x) => x.action_type === t);
    if (a) return Number(a.value) || 0;
  }
  return 0;
}

async function buscar() {
  const params = new URLSearchParams({
    fields: "name,effective_status,insights.date_preset(maximum){spend,impressions,reach,inline_link_clicks,actions}",
    filtering: JSON.stringify([{ field: "campaign.id", operator: "IN", value: CAMPANHAS }]),
    limit: "50",
  });
  const r = await fetch(`https://graph.facebook.com/${VERSAO}/${CONTA}/ads?${params}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error?.message || `HTTP ${r.status}`);

  return j.data.map((ad) => {
    const i = ad.insights?.data?.[0] || {};
    const v = (ad.name.match(/V\d/) || [""])[0];
    return {
      anuncio: ad.name.replace(/^CD\s*/, ""),
      campanha: TESTE[v] || "—",
      entrega: ENTREGA[ad.effective_status] || ad.effective_status,
      gasto: Number(i.spend) || 0,
      impressoes: Number(i.impressions) || 0,
      alcance: Number(i.reach) || 0,
      cliques: Number(i.inline_link_clicks) || 0,
      visitas: acao(i.actions, ["landing_page_view", "omni_landing_page_view"]),
      checkouts: acao(i.actions, ["omni_initiated_checkout", "offsite_conversion.fb_pixel_initiate_checkout", "initiate_checkout"]),
      compras: acao(i.actions, ["omni_purchase", "offsite_conversion.fb_pixel_purchase", "purchase"]),
    };
  }).sort((a, b) => a.anuncio.localeCompare(b.anuncio));
}

async function gravar(obj) {
  await writeFile(SAIDA + ".tmp", JSON.stringify(obj));
  await rename(SAIDA + ".tmp", SAIDA);
}

async function ciclo() {
  const agora = new Date().toISOString();
  let anterior = {};
  try { anterior = JSON.parse(await readFile(SAIDA, "utf8")); } catch {}
  if (!TOKEN) {
    await gravar({ ...anterior, erro: "Falta configurar o META_TOKEN na VPS.", erroEm: agora });
    return;
  }
  try {
    const anuncios = await buscar();
    await gravar({ atualizadoEm: agora, anuncios });
    console.log(agora, "ok", anuncios.length, "anúncios");
  } catch (e) {
    // mantém os últimos números bons e só marca o erro
    await gravar({ ...anterior, erro: String(e.message).slice(0, 200), erroEm: agora });
    console.log(agora, "erro:", String(e.message).slice(0, 200));
  }
}

await ciclo();
setInterval(ciclo, INTERVALO_MS);
