import { config } from '../config/env.js';
import { complete, aiEnabled } from '../services/aiProvider.js';
import { logger } from '../config/logger.js';

export async function buildReport(insights, opts = {}) {
  const dateLabel = opts.dateLabel
    || new Date().toLocaleDateString('fr-FR', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });

  const metricsText = formatMetricsForPrompt(insights);

  let full = null;
  if (aiEnabled()) {
    const system = [
      'Tu es analyste social media. A partir des metriques Meta brutes fournies,',
      'redige un rapport quotidien clair en francais : 3 a 5 points saillants, les tendances,',
      "puis 2 a 3 recommandations actionnables. N'invente aucun chiffre absent. Reste concis.",
    ].join(' ');
    const user = `Date: ${dateLabel}\n\nMetriques:\n${metricsText}`;
    try {
      full = await complete({ system, user, maxTokens: config.ai.maxTokens });
    } catch (err) {
      logger.warn({ err: err.message }, 'DeepSeek indisponible pour le rapport');
    }
  }

  if (!full) full = fallbackNarrative(dateLabel, metricsText);

  const summary = buildSummary(insights, dateLabel);
  return { dateLabel, summary, full, metricsText };
}

function formatMetricsForPrompt(insights) {
  const lines = [];
  const page = insights.page?.metrics || {};
  lines.push('# Page');
  for (const [k, v] of Object.entries(page)) lines.push(`- ${k}: ${fmt(v)}`);

  const ads = insights.ads?.totals || {};
  const adsKeys = Object.keys(ads).filter((k) => !['date_start', 'date_stop'].includes(k));
  if (adsKeys.length) {
    lines.push('# Publicites');
    for (const k of adsKeys) lines.push(`- ${k}: ${fmt(ads[k])}`);
  }

  const errs = [...(insights.page?.errors || []), ...(insights.ads?.errors || [])];
  if (errs.length) lines.push(`# Donnees manquantes\n- ${errs.join('\n- ')}`);

  return lines.join('\n');
}

// Resume mono-ligne (compatible parametre de template WhatsApp : pas de saut
// de ligne ni d'espaces multiples, longueur bornee).
function buildSummary(insights, dateLabel) {
  const p = insights.page?.metrics || {};
  const a = insights.ads?.totals || {};
  const parts = [];
  if (p.page_impressions != null) parts.push(`Vues ${fmt(p.page_impressions)}`);
  if (p.page_post_engagements != null) parts.push(`Interactions ${fmt(p.page_post_engagements)}`);
  if (p.page_fan_adds != null) parts.push(`+${fmt(p.page_fan_adds)} abonnes`);
  if (a.spend != null) parts.push(`Depense ${fmt(a.spend)} EUR`);
  if (a.clicks != null) parts.push(`Clics ${fmt(a.clicks)}`);
  const head = parts.length ? parts.join(' - ') : 'Donnees indisponibles';
  return `${dateLabel} : ${head}`.replace(/\s+/g, ' ').trim().slice(0, 900);
}

function fallbackNarrative(dateLabel, metricsText) {
  return `Rapport quotidien - ${dateLabel}\n\n${metricsText}\n\n(Analyse IA desactivee : AI_PROVIDER=none ou cle absente.)`;
}

function fmt(v) {
  if (v == null) return 'N/A';
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString('fr-FR') : String(v);
}
