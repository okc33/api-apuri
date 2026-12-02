const CANDIDATE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite'
];
const MAX_BODY_BYTES = 16_000;

const allowedCategories = new Set([
  'indoor_stretch',
  'indoor_exercise',
  'indoor_warmup',
  'outdoor_walk'
]);

function isLocalDevOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function resolveCorsOrigin(request, env) {
  const configured = String(env.ALLOWED_ORIGIN || '*')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!configured.length || configured.includes('*')) return '*';
  const requestOrigin = request.headers.get('Origin') || '';
  if (requestOrigin && (configured.includes(requestOrigin) || isLocalDevOrigin(requestOrigin))) {
    return requestOrigin;
  }
  return configured[0];
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin'
  };
}

function json(data, status = 200, origin = '*') {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin)
    }
  });
}

function promptFor(input) {
  return `あなたは安全重視の生活改善アプリのミッション生成AIです。
天気とユーザー希望を読み、実行しやすいミッションを最大3件JSONで生成してください。
大雨・雷雨、最高気温35度以上、最高気温10度未満では屋外活動を提案しないでください。
医療行為、危険な運動、長時間の激しい運動は提案しないでください。
許可カテゴリは indoor_stretch, indoor_exercise, indoor_warmup, outdoor_walk のみです。
所要時間は3〜30分の整数にしてください。
JSON以外は返さず、形式は {"missions":[{"title":string,"description":string,"reason":string,"category":string,"durationMinutes":number,"safetyNote":string}]} としてください。

入力:
${JSON.stringify(input)}`;
}

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Model did not return JSON');
  return JSON.parse(text.slice(start, end + 1));
}

function validatePayload(payload) {
  if (!payload || !Array.isArray(payload.missions)) throw new Error('Invalid model payload');
  const tempMax = Number(payload.weather?.tempMax);
  const severe = Boolean(payload.weather?.isSevere);
  return payload.missions.slice(0, 3).filter((m) => {
    const duration = Number(m.durationMinutes);
    if (!m.title || !m.description || !m.reason) return false;
    if (!allowedCategories.has(m.category)) return false;
    if (!Number.isInteger(duration) || duration < 3 || duration > 30) return false;
    if ((severe || tempMax >= 35 || tempMax < 10) && m.category === 'outdoor_walk') return false;
    return true;
  });
}

function getCandidateModels(env) {
  const configured = String(env.GEMINI_MODEL || '').trim();
  return configured
    ? [configured, ...CANDIDATE_MODELS.filter((m) => m !== configured)]
    : CANDIDATE_MODELS;
}

async function callGeminiModel(model, apiKey, prompt) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1500,
          responseMimeType: 'application/json'
        }
      })
    }
  );
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data, model };
}

async function discoverFlashModels(apiKey) {
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: { 'x-goog-api-key': apiKey }
    });
    if (!response.ok) return [];
    const data = await response.json().catch(() => ({}));
    const models = Array.isArray(data.models) ? data.models : [];
    const ids = models
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter(Boolean);
    const flashIds = ids.filter((id) => id.includes('flash') && !id.includes('tts') && !id.includes('image') && !id.includes('audio'));
    return flashIds.length ? flashIds : ids.filter((id) => id.startsWith('gemini'));
  } catch {
    return [];
  }
}

async function generateWithFallback(env, prompt) {
  const tried = new Set();
  let lastResult = null;

  for (const model of getCandidateModels(env)) {
    tried.add(model);
    lastResult = await callGeminiModel(model, env.GEMINI_API_KEY, prompt);
    if (lastResult.ok || lastResult.status !== 404) return lastResult;
  }

  const discovered = await discoverFlashModels(env.GEMINI_API_KEY);
  for (const model of discovered) {
    if (tried.has(model)) continue;
    tried.add(model);
    lastResult = await callGeminiModel(model, env.GEMINI_API_KEY, prompt);
    if (lastResult.ok || lastResult.status !== 404) return lastResult;
  }

  return lastResult;
}

export default {
  async fetch(request, env) {
    const origin = resolveCorsOrigin(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    const pathname = new URL(request.url).pathname;
    if (request.method === 'GET' && pathname.endsWith('/api/health')) {
      return json({ ok: true, worker: 'weather-mission-ai', geminiConfigured: Boolean(env.GEMINI_API_KEY) }, 200, origin);
    }
    if (request.method !== 'POST') return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405, origin);
    if (!env.GEMINI_API_KEY) return json({ error: 'GEMINI_API_KEY is not configured in Cloudflare Worker secrets', code: 'MISSING_GEMINI_API_KEY' }, 503, origin);

    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) return json({ error: 'Request too large', code: 'REQUEST_TOO_LARGE' }, 413, origin);

    try {
      const input = await request.json();
      const result = await generateWithFallback(env, promptFor(input));
      if (!result?.ok) {
        const detail = result?.data?.error?.message ? `: ${result.data.error.message}` : '';
        return json(
          { error: `Gemini API request failed (HTTP ${result?.status ?? 502})${detail}`, code: 'GEMINI_REQUEST_FAILED' },
          502,
          origin
        );
      }
      const text = result.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const missions = validatePayload({ ...input, ...extractJson(text) });
      if (!missions.length) return json({ error: 'Gemini returned no safe missions', code: 'NO_SAFE_MISSION' }, 502, origin);
      return json({ missions, source: 'gemini', model: result.model }, 200, origin);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'AI request failed', code: 'INVALID_GEMINI_RESPONSE' }, 502, origin);
    }
  }
};
