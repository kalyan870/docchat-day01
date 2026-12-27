function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-provider-key, x-provider-base-url, x-firecrawl-key',
    },
  });
}

function isBlockedHostname(hostname) {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local')
  ) {
    return true;
  }
  return /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
}

function htmlToReadableText(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|tr|br|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
  return { title, content: cleaned.slice(0, 40000) };
}

async function callGemini(messages, model, apiKey) {
  const targetModel = model && model !== 'smart-failover' ? model : 'gemini-3.5-flash-lite';
  const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
  const userContents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: systemMsg ? { parts: [{ text: systemMsg }] } : undefined,
        contents: userContents,
        generationConfig: { temperature: 0.2, maxOutputTokens: 700 },
      }),
    }
  );
  if (!resp.ok) throw new Error(`Gemini error (${resp.status})`);
  const data = await resp.json();
  const content = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return { provider: 'gemini', model: targetModel, content };
}

async function callOpenRouter(messages, model, apiKey, baseUrl = 'https://openrouter.ai/api/v1', provider = 'openrouter') {
  const targetModel = model && model !== 'smart-failover' ? model : 'openai/gpt-4o-mini';
  const resp = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: targetModel,
      messages,
      temperature: 0.2,
      max_tokens: 700,
    }),
  });
  if (!resp.ok) throw new Error(`${provider} error (${resp.status})`);
  const data = await resp.json();
  return {
    provider,
    model: data.model || targetModel,
    content: data?.choices?.[0]?.message?.content || '',
  };
}

async function callNvidia(messages, model, apiKey) {
  const targetModel = model && model !== 'smart-failover' ? model : 'nvidia/nemotron-3.5-lightning-30b-a3b';
  const resp = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: targetModel,
      messages,
      temperature: 0.2,
      max_tokens: 700,
      chat_template_kwargs: { enable_thinking: false },
    }),
  });
  if (!resp.ok) throw new Error(`NVIDIA error (${resp.status})`);
  const data = await resp.json();
  return { provider: 'nvidia', model: data.model || targetModel, content: data?.choices?.[0]?.message?.content || '' };
}

async function callOllamaCloud(messages, model, apiKey) {
  const targetModel = model && model !== 'smart-failover' ? model : 'deepseek-v4.1-flash';
  const resp = await fetch('https://ollama.com/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: targetModel, messages, stream: false }),
  });
  if (!resp.ok) throw new Error(`Ollama Cloud error (${resp.status})`);
  const data = await resp.json();
  return { provider: 'ollama', model: data.model || targetModel, content: data?.message?.content || '' };
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const subPath = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');

  if (request.method === 'OPTIONS') {
    return jsonResponse({}, 204);
  }

  if (subPath === 'health' && request.method === 'GET') {
    return jsonResponse({
      ok: true,
      runtime: 'cloudflare-pages-functions',
      d1Bound: Boolean(env.DB),
      geminiConfigured: Boolean(env.GEMINI_API_KEY),
      nvidiaConfigured: Boolean(env.NVIDIA_API_KEY),
      ollamaConfigured: Boolean(env.OLLAMA_API_KEY),
      openrouterConfigured: Boolean(env.OPENROUTER_API_KEY),
    });
  }

  if (subPath === 'providers' && request.method === 'GET') {
    const hasGemini = Boolean(env.GEMINI_API_KEY);
    const hasNvidia = Boolean(env.NVIDIA_API_KEY);
    const hasOllamaCloud = Boolean(env.OLLAMA_API_KEY);
    const hasOpenRouter = Boolean(env.OPENROUTER_API_KEY);
    const hasOpenAI = Boolean(env.OPENAI_API_KEY);
    return jsonResponse({
      providers: [
        { id: 'auto', label: 'Auto (Fastest Fallback)', available: hasGemini || hasNvidia || hasOllamaCloud || hasOpenRouter || hasOpenAI, requiresKey: false, models: ['smart-failover'], defaultModel: 'smart-failover' },
        { id: 'gemini', label: 'Google Gemini', available: hasGemini, requiresKey: true, models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'], defaultModel: 'gemini-3.5-flash-lite' },
        { id: 'nvidia', label: 'NVIDIA NIM', available: hasNvidia, requiresKey: true, models: ['nvidia/nemotron-3.5-lightning-30b-a3b'], defaultModel: 'nvidia/nemotron-3.5-lightning-30b-a3b' },
        { id: 'ollama', label: 'Ollama Cloud', available: hasOllamaCloud, requiresKey: true, models: ['deepseek-v4.1-flash', 'gemma4:31b', 'kimi-k3', 'mimo-v2.6-flash'], defaultModel: 'deepseek-v4.1-flash' },
        { id: 'openrouter', label: 'OpenRouter', available: hasOpenRouter, requiresKey: true, models: ['openai/gpt-4o-mini', 'google/gemini-2.5-flash-lite', 'meta-llama/llama-3.3-70b-instruct:free', 'openrouter/auto'], defaultModel: 'openai/gpt-4o-mini' },
        { id: 'openai', label: 'OpenAI-Compatible', available: hasOpenAI, requiresKey: true, models: ['gpt-4o-mini', 'gpt-4.1-mini'], defaultModel: 'gpt-4o-mini' },
        { id: 'offline', label: 'Offline Extractive', available: true, requiresKey: false, models: ['built-in-tfidf'], defaultModel: 'built-in-tfidf' },
      ],
      firecrawlConfigured: Boolean(env.FIRECRAWL_API_KEY),
    });
  }

  if (subPath === 'scrape' && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    let parsed;
    try {
      parsed = new URL(String(body.url || '').trim());
    } catch {
      return jsonResponse({ error: 'Invalid URL' }, 400);
    }
    if (!['http:', 'https:'].includes(parsed.protocol) || isBlockedHostname(parsed.hostname)) {
      return jsonResponse({ error: 'Blocked or unsupported URL' }, 400);
    }
    const resp = await fetch(parsed.toString(), { headers: { 'User-Agent': 'DocChatBot/1.0' } });
    if (!resp.ok) return jsonResponse({ error: `HTTP ${resp.status}` }, 502);
    const extracted = htmlToReadableText(await resp.text());
    return jsonResponse({
      url: parsed.toString(),
      title: extracted.title || parsed.hostname,
      content: extracted.content,
      method: 'builtin',
    });
  }

  if (subPath === 'chat' && request.method === 'POST') {
    const started = Date.now();
    const body = await request.json().catch(() => ({}));
    const provider = body.provider || 'auto';
    const model = body.model || '';
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const headerKey = request.headers.get('x-provider-key') || '';
    const headerBaseUrl = request.headers.get('x-provider-base-url') || '';

    try {
      let result;
      if (provider === 'auto') {
        if (env.GEMINI_API_KEY) {
          try { result = await callGemini(messages, '', env.GEMINI_API_KEY); } catch { /* failover */ }
        }
        if (!result && env.NVIDIA_API_KEY) {
          try { result = await callNvidia(messages, '', env.NVIDIA_API_KEY); } catch { /* failover */ }
        }
        if (!result && env.OLLAMA_API_KEY) {
          try { result = await callOllamaCloud(messages, '', env.OLLAMA_API_KEY); } catch { /* failover */ }
        }
        if (!result && env.OPENROUTER_API_KEY) {
          result = await callOpenRouter(messages, '', env.OPENROUTER_API_KEY);
        }
        if (!result) return jsonResponse({ error: 'No live cloud provider configured.' }, 503);
      } else if (provider === 'gemini') {
        result = await callGemini(messages, model, headerKey || env.GEMINI_API_KEY || '');
      } else if (provider === 'nvidia') {
        result = await callNvidia(messages, model, headerKey || env.NVIDIA_API_KEY || '');
      } else if (provider === 'ollama') {
        try {
          result = await callOllamaCloud(messages, model, headerKey || env.OLLAMA_API_KEY || '');
        } catch (err) {
          if (String(err.message).includes('402') && env.GEMINI_API_KEY) {
            result = await callGemini(messages, '', env.GEMINI_API_KEY);
          } else if (String(err.message).includes('402') && env.OPENROUTER_API_KEY) {
            result = await callOpenRouter(messages, '', env.OPENROUTER_API_KEY);
          } else {
            throw err;
          }
        }
      } else if (provider === 'openrouter') {
        result = await callOpenRouter(messages, model, headerKey || env.OPENROUTER_API_KEY || '');
      } else if (provider === 'openai') {
        result = await callOpenRouter(messages, model || 'gpt-4o-mini', headerKey || env.OPENAI_API_KEY || '', headerBaseUrl || 'https://api.openai.com/v1', 'openai');
      } else {
        return jsonResponse({ error: `Provider "${provider}" unavailable on cloud.` }, 400);
      }

      return jsonResponse({
        provider: result.provider,
        model: result.model,
        latencyMs: Date.now() - started,
        message: { role: 'assistant', content: result.content },
      });
    } catch (err) {
      return jsonResponse({ error: err.message || 'Upstream error' }, 502);
    }
  }

  return jsonResponse({ error: 'Not found' }, 404);
}
