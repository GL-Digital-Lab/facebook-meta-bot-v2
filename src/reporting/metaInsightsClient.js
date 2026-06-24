import axios from 'axios';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { pagesRepo } from '../repositories/pagesRepo.js';

const graph = (v) => `https://graph.facebook.com/${v}`;

function numify(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}

// Serie datee Page Insights : conserve TOUTES les valeurs (avec end_time) pour
// alimenter les courbes. Chaque metric isolee => une metric depreciee n'invalide
// pas le reste.
export async function getPageInsightsSeries(page, opts = {}) {
  const metrics = opts.metrics || config.report.pageMetrics;
  const period = opts.period || config.report.period;
  const token = page.pageAccessToken;
  const out = { samples: [], latest: {}, errors: [] };

  if (!page.fbPageId || !token) {
    out.errors.push('fb_page_id ou token manquant');
    return out;
  }

  for (const metric of metrics) {
    try {
      const res = await axios.get(`${graph(config.metaGraphVersion)}/${page.fbPageId}/insights/${metric}`, {
        params: { period, access_token: token },
        timeout: config.metaRequestTimeoutMs,
      });
      const values = res.data?.data?.[0]?.values || [];
      for (const v of values) {
        const val = numify(v.value);
        if (val == null) continue;
        out.samples.push({ source: 'page', metric, end_time: v.end_time || null, value: val });
      }
      if (values.length) {
        const last = numify(values[values.length - 1].value);
        if (last != null) out.latest[metric] = last;
      }
    } catch (err) {
      const msg = err.response?.data?.error?.message || err.message;
      logger.warn({ pageId: page.id, metric, msg }, 'Page Insights metric indisponible');
      out.errors.push(`${metric}: ${msg}`);
    }
  }
  return out;
}

// Ads Insights datees (time_increment=1) — best effort : si la page n'a pas de
// compte pub ou si le token n'a pas ads_read, on ignore silencieusement.
export async function getAdsInsightsSeries(page, opts = {}) {
  const fields = opts.fields || config.report.adsFields;
  const token = page.pageAccessToken;
  const out = { samples: [], totals: {}, errors: [] };

  if (!page.adAccountId || !token) return out;

  const act = page.adAccountId.startsWith('act_') ? page.adAccountId : `act_${page.adAccountId}`;
  try {
    const res = await axios.get(`${graph(config.metaGraphVersion)}/${act}/insights`, {
      params: {
        fields: fields.join(','),
        time_increment: 1,
        date_preset: 'last_14d',
        level: 'account',
        access_token: token,
      },
      timeout: config.metaRequestTimeoutMs,
    });
    const rows = res.data?.data || [];
    for (const row of rows) {
      const day = row.date_stop || row.date_start || null;
      for (const f of fields) {
        const val = numify(row[f]);
        if (val == null) continue;
        out.samples.push({ source: 'ads', metric: f, end_time: day ? `${day}T12:00:00+0000` : null, value: val });
      }
    }
    if (rows.length) {
      const last = rows[rows.length - 1];
      for (const f of fields) {
        const v = numify(last[f]);
        if (v != null) out.totals[f] = v;
      }
    }
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message;
    logger.warn({ pageId: page.id, msg }, 'Ads Insights indisponible');
    out.errors.push(`ads: ${msg}`);
  }
  return out;
}

// Un token mort sur UNE page ne doit pas vider le dashboard : allSettled.
export async function collectPageBundle(page) {
  const [pageRes, adsRes] = await Promise.allSettled([
    getPageInsightsSeries(page),
    getAdsInsightsSeries(page),
  ]);
  const pageData = pageRes.status === 'fulfilled'
    ? pageRes.value
    : { samples: [], latest: {}, errors: [String(pageRes.reason)] };
  const adsData = adsRes.status === 'fulfilled'
    ? adsRes.value
    : { samples: [], totals: {}, errors: [String(adsRes.reason)] };

  return {
    pageId: page.id,
    slug: page.slug,
    name: page.name,
    samples: [...pageData.samples, ...adsData.samples],
    latest: { page: pageData.latest, ads: adsData.totals },
    errors: [...pageData.errors, ...adsData.errors],
    tokenOk: Boolean(page.pageAccessToken) && pageData.errors.length === 0,
    collectedAt: new Date().toISOString(),
  };
}

export async function collectAllPages() {
  const pages = await pagesRepo.listEnabledWithSecrets();
  const results = await Promise.allSettled(pages.map((p) => collectPageBundle(p)));
  return results.map((r, i) =>
    r.status === 'fulfilled'
      ? r.value
      : {
          pageId: pages[i].id,
          name: pages[i].name,
          samples: [],
          latest: { page: {}, ads: {} },
          errors: [String(r.reason)],
          tokenOk: false,
        });
}

// Agrege toutes les pages pour le rapport quotidien (recap WhatsApp).
// Conserve la forme attendue par reportBuilder (page.metrics / ads.totals).
export async function collectInsights() {
  const bundles = await collectAllPages();
  const page = {};
  const ads = {};
  for (const b of bundles) {
    for (const [k, v] of Object.entries(b.latest.page || {})) page[k] = (page[k] || 0) + (Number(v) || 0);
    for (const [k, v] of Object.entries(b.latest.ads || {})) ads[k] = (ads[k] || 0) + (Number(v) || 0);
  }
  return {
    collectedAt: new Date().toISOString(),
    page: { source: 'page', metrics: page, errors: [] },
    ads: { source: 'ads', totals: ads, errors: [] },
    perPage: bundles.map((b) => ({ name: b.name, latest: b.latest, errors: b.errors, tokenOk: b.tokenOk })),
  };
}
