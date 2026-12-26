import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load machine-local .env without external dependencies or logging secret values
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const API_PORT = Number(process.env.API_PORT || 3002);
const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const DEFAULT_MODEL = process.env.DEFAULT_OLLAMA_MODEL || 'qwen3.5:4b';
const DEFAULT_GEMINI_MODEL = process.env.DEFAULT_GEMINI_MODEL || 'gemini-3.5-flash-lite';
const DEFAULT_OPENROUTER_MODEL = process.env.DEFAULT_OPENROUTER_MODEL || 'openai/gpt-4o-mini';

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-provider-key, x-provider-base-url, x-firecrawl-key',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

async function fetchWithRetry(url, options = {}, timeoutMs = 45000, retries = 0, { closeConnection = false } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = {
        ...(closeConnection ? { Connection: 'close' } : {}),
        ...(options.headers || {}),
      };
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });
      clearTimeout(timer);
      return response;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 300));
      }
    }
  }
  throw lastError;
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
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
    return true;
  }
  return false;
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

async function getOllamaModels() {
  const response = await fetchWithRetry(`${OLLAMA_BASE_URL}/api/tags`, {}, 4000, 1, { closeConnection: true });
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  const data = await response.json();
  return Array.isArray(data.models) ? data.models.map((m) => m.name).filter(Boolean) : [];
}

function formatError(err) {
  if (!err) return 'Unknown error';
  if (err.name === 'AbortError') return 'Request timed out waiting for the model server.';
  const causeMsg = err.cause && err.cause.message ? ` (${err.cause.message})` : '';
  return `${err.message || String(err)}${causeMsg}`;
}

async function callProvider(provider, model, messages, headerKey, headerBaseUrl) {
  if (provider === 'ollama') {
    const response = await fetchWithRetry(
      `${OLLAMA_BASE_URL}/api/chat`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: model || DEFAULT_MODEL,
          messages,
          stream: false,
          think: false,
          keep_alive: '15m',
          options: { temperature: 0.2, num_predict: 512 },
        }),
      },
      90000,
      0,
      { closeConnection: true }
    );
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Ollama error (${response.status}): ${text.slice(0, 200)}`);
    }
    const data = await response.json();
    return { provider: 'ollama', model: data.model || model || DEFAULT_MODEL, content: data.message?.content || '' };
  }

  if (provider === 'gemini') {
    const apiKey = headerKey || process.env.GEMINI_API_KEY || '';
    if (!apiKey) throw new Error('Missing Gemini API key.');
    const targetModel = model || DEFAULT_GEMINI_MODEL;
    const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
    const userContents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));
    const response = await fetchWithRetry(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: systemMsg ? { parts: [{ text: systemMsg }] } : undefined,
          contents: userContents,
          generationConfig: { temperature: 0.2, maxOutputTokens: 700 },
        }),
      },
      25000,
      0
    );
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Gemini error (${response.status}): ${text.slice(0, 220)}`);
    }
    const data = await response.json();
    const content = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    return { provider: 'gemini', model: targetModel, content };
  }

  if (provider === 'openrouter' || provider === 'openai') {
    const apiKey =
      headerKey ||
      (provider === 'openrouter' ? process.env.OPENROUTER_API_KEY : process.env.OPENAI_API_KEY) ||
      '';
    if (!apiKey) throw new Error(`Missing API key for ${provider}.`);
    const baseUrl = (
      headerBaseUrl ||
      (provider === 'openrouter'
        ? 'https://openrouter.ai/api/v1'
        : process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1')
    ).replace(/\/+$/, '');
    const targetModel = model || (provider === 'openrouter' ? DEFAULT_OPENROUTER_MODEL : 'gpt-4o-mini');
    const response = await fetchWithRetry(
      `${baseUrl}/chat/completions`,
      {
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
      },
      25000,
      0
    );
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`${provider} error (${response.status}): ${text.slice(0, 220)}`);
    }
    const data = await response.json();
    return {
      provider,
      model: data.model || targetModel,
      content: data?.choices?.[0]?.message?.content || '',
    };
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${API_PORT}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-provider-key, x-provider-base-url, x-firecrawl-key',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, { ok: true, ollamaBaseUrl: OLLAMA_BASE_URL, defaultModel: DEFAULT_MODEL });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/integrations') {
    sendJson(res, 200, {
      integrations: [
        {
          id: 'cf-d1',
          label: 'Cloudflare D1 (Database)',
          configured: Boolean(process.env.CF_ACCOUNT_ID && process.env.CF_D1_DATABASE_ID && process.env.CF_API_TOKEN),
          envVar: 'CF_ACCOUNT_ID / CF_D1_DATABASE_ID',
        },
        {
          id: 'cf-r2',
          label: 'Cloudflare R2 (Storage)',
          configured: Boolean(process.env.CF_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_BUCKET_NAME),
          envVar: 'R2_ACCESS_KEY_ID / R2_BUCKET_NAME',
        },
        {
          id: 'cf-access',
          label: 'Cloudflare Access (Auth)',
          configured: Boolean(process.env.CF_ACCESS_TEAM_DOMAIN && process.env.CF_ACCESS_AUD),
          envVar: 'CF_ACCESS_TEAM_DOMAIN / CF_ACCESS_AUD',
        },
        {
          id: 'firecrawl',
          label: 'Firecrawl (Web Scraping)',
          configured: Boolean(process.env.FIRECRAWL_API_KEY),
          envVar: 'FIRECRAWL_API_KEY',
        },
      ],
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/providers') {
    let ollamaOnline = false;
    let ollamaModels = [];
    try {
      ollamaModels = await getOllamaModels();
      ollamaOnline = ollamaModels.length > 0;
    } catch {
      ollamaOnline = false;
    }

    const geminiReady = Boolean(process.env.GEMINI_API_KEY);
    const openrouterReady = Boolean(process.env.OPENROUTER_API_KEY);
    const openaiReady = Boolean(process.env.OPENAI_API_KEY);

    sendJson(res, 200, {
      providers: [
        {
          id: 'auto',
          label: 'Auto (Fastest Fallback)',
          available: geminiReady || openrouterReady || ollamaOnline,
          requiresKey: false,
          models: ['smart-failover'],
          defaultModel: 'smart-failover',
        },
        {
          id: 'gemini',
          label: 'Google Gemini',
          available: geminiReady,
          requiresKey: true,
          models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
          defaultModel: DEFAULT_GEMINI_MODEL,
        },
        {
          id: 'openrouter',
          label: 'OpenRouter',
          available: openrouterReady,
          requiresKey: true,
          models: [
            'openai/gpt-4o-mini',
            'google/gemini-2.5-flash-lite',
            'meta-llama/llama-3.3-70b-instruct:free',
            'openrouter/auto',
          ],
          defaultModel: DEFAULT_OPENROUTER_MODEL,
        },
        {
          id: 'ollama',
          label: 'Ollama (Local)',
          available: ollamaOnline,
          requiresKey: false,
          models: ollamaModels,
          defaultModel: ollamaModels.includes(DEFAULT_MODEL) ? DEFAULT_MODEL : ollamaModels[0] || DEFAULT_MODEL,
        },
        {
          id: 'openai',
          label: 'OpenAI-Compatible',
          available: openaiReady,
          requiresKey: true,
          models: ['gpt-4o-mini', 'gpt-4.1-mini', 'llama-3.3-70b-versatile'],
          defaultModel: 'gpt-4o-mini',
        },
        {
          id: 'offline',
          label: 'Offline Extractive',
          available: true,
          requiresKey: false,
          models: ['built-in-tfidf'],
          defaultModel: 'built-in-tfidf',
        },
      ],
      firecrawlConfigured: Boolean(process.env.FIRECRAWL_API_KEY),
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/scrape') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, { error: formatError(err) });
      return;
    }

    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      sendJson(res, 400, { error: 'Please enter a valid http:// or https:// URL.' });
      return;
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      sendJson(res, 400, { error: 'Only http:// and https:// URLs are supported.' });
      return;
    }

    if (isBlockedHostname(parsedUrl.hostname)) {
      sendJson(res, 400, { error: 'Local/private network URLs are blocked for security.' });
      return;
    }

    const firecrawlKey =
      (typeof req.headers['x-firecrawl-key'] === 'string' && req.headers['x-firecrawl-key'].trim()) ||
      process.env.FIRECRAWL_API_KEY ||
      '';

    if (firecrawlKey) {
      try {
        const fcRes = await fetchWithRetry(
          'https://api.firecrawl.dev/v1/scrape',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${firecrawlKey}`,
            },
            body: JSON.stringify({ url: parsedUrl.toString(), formats: ['markdown'] }),
          },
          25000,
          0
        );
        if (fcRes.ok) {
          const fcData = await fcRes.json();
          const markdown = fcData?.data?.markdown || '';
          const title = fcData?.data?.metadata?.title || parsedUrl.hostname;
          if (markdown.trim()) {
            sendJson(res, 200, {
              title,
              url: parsedUrl.toString(),
              content: markdown.trim().slice(0, 40000),
              method: 'firecrawl',
            });
            return;
          }
        }
      } catch {
        // Fallback to built-in scraper
      }
    }

    try {
      const pageRes = await fetchWithRetry(
        parsedUrl.toString(),
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; DocChatBot/1.0)',
            Accept: 'text/html,text/plain,application/json;q=0.9,*/*;q=0.8',
          },
        },
        15000,
        1
      );
      if (!pageRes.ok) {
        sendJson(res, 502, { error: `Remote site returned HTTP ${pageRes.status}.` });
        return;
      }
      const contentType = pageRes.headers.get('content-type') || '';
      const rawText = await pageRes.text();
      const extracted = contentType.includes('html')
        ? htmlToReadableText(rawText)
        : { title: parsedUrl.pathname.split('/').pop() || parsedUrl.hostname, content: rawText.slice(0, 40000) };

      if (!extracted.content.trim()) {
        sendJson(res, 422, { error: 'No readable text could be extracted from that page.' });
        return;
      }

      sendJson(res, 200, {
        title: extracted.title || parsedUrl.hostname,
        url: parsedUrl.toString(),
        content: extracted.content,
        method: 'builtin',
      });
    } catch (err) {
      sendJson(res, 502, { error: `Failed to fetch URL: ${formatError(err)}` });
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/chat') {
    const start = Date.now();
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, { error: formatError(err) });
      return;
    }

    const provider = typeof body.provider === 'string' ? body.provider : 'auto';
    const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : '';
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const headerKey = typeof req.headers['x-provider-key'] === 'string' ? req.headers['x-provider-key'].trim() : '';
    const headerBaseUrl =
      typeof req.headers['x-provider-base-url'] === 'string' ? req.headers['x-provider-base-url'].trim() : '';

    if (messages.length === 0) {
      sendJson(res, 400, { error: 'messages array is required' });
      return;
    }

    if (provider === 'auto') {
      const chain = [
        ...(process.env.GEMINI_API_KEY ? [{ id: 'gemini', model: DEFAULT_GEMINI_MODEL }] : []),
        ...(process.env.OPENROUTER_API_KEY ? [{ id: 'openrouter', model: DEFAULT_OPENROUTER_MODEL }] : []),
        { id: 'ollama', model: DEFAULT_MODEL },
      ];
      const errors = [];
      for (const candidate of chain) {
        try {
          const result = await callProvider(candidate.id, candidate.model, messages, '', '');
          sendJson(res, 200, {
            provider: result.provider,
            model: result.model,
            latencyMs: Date.now() - start,
            message: { role: 'assistant', content: result.content },
          });
          return;
        } catch (err) {
          errors.push(`${candidate.id}: ${formatError(err)}`);
        }
      }
      sendJson(res, 503, {
        error: `All live providers failed (${errors.join(' | ')}). Use Offline Extractive mode.`,
      });
      return;
    }

    try {
      const result = await callProvider(provider, model, messages, headerKey, headerBaseUrl);
      sendJson(res, 200, {
        provider: result.provider,
        model: result.model,
        latencyMs: Date.now() - start,
        message: { role: 'assistant', content: result.content },
      });
    } catch (err) {
      sendJson(res, 503, {
        error: `${provider} request failed: ${formatError(err)}. You can retry, switch to Auto, or use Offline Extractive mode.`,
      });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(API_PORT, '127.0.0.1', () => {
  console.log(`DocChat API proxy listening at http://127.0.0.1:${API_PORT} -> ${OLLAMA_BASE_URL}`);
});
