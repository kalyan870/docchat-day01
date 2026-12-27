const DEFAULT_GEMINI_MODEL = process.env.DEFAULT_GEMINI_MODEL || 'gemini-3.5-flash-lite';
const DEFAULT_NVIDIA_MODEL = process.env.DEFAULT_NVIDIA_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b';
const DEFAULT_OPENROUTER_MODEL = process.env.DEFAULT_OPENROUTER_MODEL || 'openai/gpt-4o-mini';
const DEFAULT_OLLAMA_CLOUD_MODEL = process.env.DEFAULT_OLLAMA_CLOUD_MODEL || 'deepseek-v4.1-flash';

async function callNvidia(messages, model, apiKey) {
  if (!apiKey) throw new Error('NVIDIA key not configured on server.');
  const targetModel = model && model !== 'smart-failover' ? model : DEFAULT_NVIDIA_MODEL;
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
  if (!resp.ok) {
    const t = await resp.text().catch(() => '');
    throw new Error(`NVIDIA error (${resp.status}): ${t.slice(0, 180)}`);
  }
  const data = await resp.json();
  return {
    provider: 'nvidia',
    model: data.model || targetModel,
    content: data?.choices?.[0]?.message?.content || '',
  };
}

async function callOllamaCloud(messages, model, apiKey) {
  if (!apiKey) throw new Error('Ollama Cloud key not configured on server.');
  const targetModel = model && model !== 'smart-failover' ? model : DEFAULT_OLLAMA_CLOUD_MODEL;
  const resp = await fetch('https://ollama.com/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: targetModel,
      messages,
      stream: false,
    }),
  });
  if (!resp.ok) {
    const t = await resp.text().catch(() => '');
    throw new Error(`Ollama Cloud error (${resp.status}): ${t.slice(0, 180)}`);
  }
  const data = await resp.json();
  return {
    provider: 'ollama',
    model: data.model || targetModel,
    content: data?.message?.content || '',
  };
}

async function callGemini(messages, model, apiKey) {
  if (!apiKey) throw new Error('Gemini key not configured on server.');
  const targetModel = model && model !== 'smart-failover' ? model : DEFAULT_GEMINI_MODEL;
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
  if (!resp.ok) {
    const t = await resp.text().catch(() => '');
    throw new Error(`Gemini error (${resp.status}): ${t.slice(0, 180)}`);
  }
  const data = await resp.json();
  const content = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return { provider: 'gemini', model: targetModel, content };
}

async function callOpenRouter(messages, model, apiKey, baseUrl = 'https://openrouter.ai/api/v1', provider = 'openrouter') {
  if (!apiKey) throw new Error(`${provider} key not configured on server.`);
  const targetModel = model && model !== 'smart-failover' ? model : DEFAULT_OPENROUTER_MODEL;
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
  if (!resp.ok) {
    const t = await resp.text().catch(() => '');
    throw new Error(`${provider} error (${resp.status}): ${t.slice(0, 180)}`);
  }
  const data = await resp.json();
  return {
    provider,
    model: data.model || targetModel,
    content: data?.choices?.[0]?.message?.content || '',
  };
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-provider-key, x-provider-base-url');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const started = Date.now();
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const provider = body.provider || 'auto';
  const model = body.model || '';
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const headerKey = req.headers['x-provider-key'] || '';
  const headerBaseUrl = req.headers['x-provider-base-url'] || '';

  if (messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  try {
    let result;
    if (provider === 'auto') {
      const errors = [];
      if (process.env.GEMINI_API_KEY) {
        try {
          result = await callGemini(messages, '', process.env.GEMINI_API_KEY);
        } catch (err) {
          errors.push(`gemini: ${err.message}`);
        }
      }
      if (!result && process.env.NVIDIA_API_KEY) {
        try {
          result = await callNvidia(messages, '', process.env.NVIDIA_API_KEY);
        } catch (err) {
          errors.push(`nvidia: ${err.message}`);
        }
      }
      if (!result && process.env.OLLAMA_API_KEY) {
        try {
          result = await callOllamaCloud(messages, '', process.env.OLLAMA_API_KEY);
        } catch (err) {
          errors.push(`ollama: ${err.message}`);
        }
      }
      if (!result && process.env.OPENROUTER_API_KEY) {
        try {
          result = await callOpenRouter(messages, '', process.env.OPENROUTER_API_KEY);
        } catch (err) {
          errors.push(`openrouter: ${err.message}`);
        }
      }
      if (!result) {
        return res.status(503).json({
          error: `No live provider succeeded (${errors.join(' | ') || 'keys not configured'}).`,
        });
      }
    } else if (provider === 'gemini') {
      result = await callGemini(messages, model, headerKey || process.env.GEMINI_API_KEY || '');
    } else if (provider === 'nvidia') {
      result = await callNvidia(messages, model, headerKey || process.env.NVIDIA_API_KEY || '');
    } else if (provider === 'ollama') {
      try {
        result = await callOllamaCloud(messages, model, headerKey || process.env.OLLAMA_API_KEY || '');
      } catch (err) {
        if (String(err.message).includes('402') && process.env.GEMINI_API_KEY) {
          result = await callGemini(messages, '', process.env.GEMINI_API_KEY);
        } else if (String(err.message).includes('402') && process.env.OPENROUTER_API_KEY) {
          result = await callOpenRouter(messages, '', process.env.OPENROUTER_API_KEY);
        } else {
          throw err;
        }
      }
    } else if (provider === 'openrouter') {
      result = await callOpenRouter(messages, model, headerKey || process.env.OPENROUTER_API_KEY || '');
    } else if (provider === 'openai') {
      result = await callOpenRouter(
        messages,
        model || 'gpt-4o-mini',
        headerKey || process.env.OPENAI_API_KEY || '',
        headerBaseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
        'openai'
      );
    } else {
      return res.status(400).json({ error: `Provider "${provider}" is not available on cloud hosting.` });
    }

    return res.status(200).json({
      provider: result.provider,
      model: result.model,
      latencyMs: Date.now() - started,
      message: { role: 'assistant', content: result.content },
    });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Upstream provider error' });
  }
}
