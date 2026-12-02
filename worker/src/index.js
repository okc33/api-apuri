const CANDIDATE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite'
];
const MAX_BODY_BYTES = 16_000;
const ALLOWED_PERSONAS = new Set(['dog', 'grandma', 'operator', 'scientist', 'lady', 'sergeant', 'blackcat']);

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

function isOutdoorBlocked(weather) {
  const rawTempMax = weather?.tempMax;
  const tempMax = rawTempMax === null || rawTempMax === undefined || rawTempMax === '' ? NaN : Number(rawTempMax);
  return Boolean(weather?.isSevere)
    || !Number.isFinite(tempMax)
    || tempMax >= 35
    || tempMax < 10;
}

function resolveEffectiveEnvironment(weather, preferences) {
  const requested = String(preferences?.environment || 'any');
  if (requested === 'outdoor' && isOutdoorBlocked(weather)) return 'indoor';
  if (requested === 'indoor' || requested === 'outdoor') return requested;
  return 'any';
}

function promptFor(input) {
  const effectiveEnv = resolveEffectiveEnvironment(input?.weather, input?.preferences);
  const targetMinutes = Number(input?.preferences?.durationMinutes) || 10;
  const envRule = effectiveEnv === 'outdoor'
    ? 'ユーザーは「屋外(outdoor)」を希望しており、屋外活動が安全な気象条件です。全件の category を必ず "outdoor_walk" にしてください（降水確率が高い場合は雨具・足元の注意を safetyNote に記載し、内容を変えて複数候補を作ってください）。'
    : effectiveEnv === 'indoor'
      ? '屋内活動が指定または安全上必要です。全件の category を必ず "indoor_stretch", "indoor_exercise", "indoor_warmup" のいずれかにし、"outdoor_walk" は含めないでください。'
      : '場所はおまかせ(any)です。天候と気分に合うものを屋内・屋外から安全に選んでください。';

  return `あなたは安全重視の生活改善アプリのミッション生成AIです。
天気とユーザー希望を読み、実行しやすいミッションを2〜3件JSONで生成してください。
安全ルール（最優先）:
- 大雨・雷雨（isSevere=true）、最高気温35度以上、最高気温10度未満、または気温不明時は屋外活動（outdoor_walk）を絶対に提案しないでください。
- 医療行為、危険な運動、長時間の激しい運動は提案しないでください。
指定条件:
- ${envRule}
- 所要時間は希望（${targetMinutes}分前後）を優先し、3〜30分の整数にしてください。
- 許可カテゴリは indoor_stretch, indoor_exercise, indoor_warmup, outdoor_walk のみです。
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

function diagnosisPrompt(answers) {
  return `あなたはLife Pilot: Rebootの相性診断AIです。医学的診断はせず、行動サポートの相性だけを判定してください。回答を分析し、必ず次のJSONだけを返してください。recommendedPersonaIdは dog, grandma, operator, scientist, lady, sergeant, blackcat のいずれかです。typeとanalysisとreasonとgreetingは日本語の短文にしてください。\n{"type":string,"analysis":string,"recommendedPersonaId":string,"reason":string,"greeting":string}\n回答:${JSON.stringify(answers)}`;
}

async function diagnoseWithGemini(env, answers) {
  const result = await callGeminiModel(getCandidateModels(env)[0], env.GEMINI_API_KEY, diagnosisPrompt(answers));
  if (!result.ok) throw new Error('Gemini diagnosis request failed');
  const text = result.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const payload = extractJson(text);
  if (!ALLOWED_PERSONAS.has(payload.recommendedPersonaId)) throw new Error('Invalid recommended persona');
  for (const key of ['type', 'analysis', 'reason', 'greeting']) if (!String(payload[key] || '').trim()) throw new Error('Incomplete diagnosis');
  return { type: String(payload.type).slice(0, 80), analysis: String(payload.analysis).slice(0, 240), recommendedPersonaId: payload.recommendedPersonaId, reason: String(payload.reason).slice(0, 240), greeting: String(payload.greeting).slice(0, 240) };
}

function validatePayload(payload) {
  if (!payload || !Array.isArray(payload.missions)) throw new Error('Invalid model payload');
  const outdoorBlocked = isOutdoorBlocked(payload.weather);
  const effectiveEnv = resolveEffectiveEnvironment(payload.weather, payload.preferences);
  return payload.missions
    .slice(0, 5)
    .map((m) => ({ ...m, durationMinutes: Number(m?.durationMinutes) }))
    .filter((m) => {
      if (!m.title || !m.description || !m.reason) return false;
      if (!allowedCategories.has(m.category)) return false;
      if (!Number.isInteger(m.durationMinutes) || m.durationMinutes < 3 || m.durationMinutes > 30) return false;
      if (outdoorBlocked && m.category === 'outdoor_walk') return false;
      if (effectiveEnv === 'indoor' && m.category === 'outdoor_walk') return false;
      if (effectiveEnv === 'outdoor' && m.category !== 'outdoor_walk') return false;
      return true;
    })
    .slice(0, 3);
}

function getCandidateModels(env) {
  const configured = String(env.GEMINI_MODEL || '').trim();
  return configured
    ? [configured, ...CANDIDATE_MODELS.filter((m) => m !== configured)]
    : CANDIDATE_MODELS;
}

function generationConfigFor(model) {
  const config = {
    temperature: 0.7,
    maxOutputTokens: 2048,
    responseMimeType: 'application/json'
  };
  if (model.startsWith('gemini-3')) {
    config.thinkingConfig = { thinkingLevel: 'MINIMAL' };
  } else if (model.startsWith('gemini-2.5')) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }
  return config;
}

async function callGeminiModel(model, apiKey, prompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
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
          generationConfig: generationConfigFor(model)
        }),
        signal: controller.signal
      }
    );
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data, model };
  } catch (error) {
    if (error?.name === 'AbortError') {
      return { ok: false, status: 504, data: { error: { message: 'Upstream model timed out (8s)' } }, model };
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function isRetryableStatus(status) {
  return status === 404 || status === 429 || status >= 500;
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

function tryExtractValidMissions(input, result) {
  const text = result.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const missions = validatePayload({ ...input, ...extractJson(text) });
  if (!missions.length) throw new Error('Gemini returned no safe missions');
  return missions;
}

async function generateMissionsWithFallback(env, input) {
  const prompt = promptFor(input);
  const tried = new Set();
  let lastError = null;

  const attemptModel = async (model) => {
    tried.add(model);
    const result = await callGeminiModel(model, env.GEMINI_API_KEY, prompt);
    if (!result.ok) {
      const detail = result.data?.error?.message ? `: ${result.data.error.message}` : '';
      const error = new Error(`Gemini API request failed (HTTP ${result.status})${detail}`);
      error.code = 'GEMINI_REQUEST_FAILED';
      error.retryable = isRetryableStatus(result.status);
      throw error;
    }
    try {
      const missions = tryExtractValidMissions(input, result);
      return { missions, model };
    } catch (parseError) {
      const error = parseError instanceof Error ? parseError : new Error('Invalid Gemini response');
      error.code = error.message === 'Gemini returned no safe missions' ? 'NO_SAFE_MISSION' : 'INVALID_GEMINI_RESPONSE';
      error.retryable = true;
      throw error;
    }
  };

  for (const model of getCandidateModels(env)) {
    try {
      return await attemptModel(model);
    } catch (error) {
      lastError = error;
      if (!error.retryable) throw error;
    }
  }

  const discovered = (await discoverFlashModels(env.GEMINI_API_KEY))
    .filter((model) => !tried.has(model))
    .slice(0, 2);
  for (const model of discovered) {
    try {
      return await attemptModel(model);
    } catch (error) {
      lastError = error;
      if (!error.retryable) throw error;
    }
  }

  throw lastError || new Error('AI request failed');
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
      if (pathname.endsWith('/api/diagnosis')) {
        return json(await diagnoseWithGemini(env, input.answers || {}), 200, origin);
      }
      const { missions, model } = await generateMissionsWithFallback(env, input);
      return json({ missions, source: 'gemini', model }, 200, origin);
    } catch (error) {
      return json(
        { error: error instanceof Error ? error.message : 'AI request failed', code: error?.code || 'INVALID_GEMINI_RESPONSE' },
        502,
        origin
      );
    }
  }
};
