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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const rawUrl = String(body.url || '').trim();
  if (!rawUrl) return res.status(400).json({ error: 'URL is required' });

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Invalid URL format' });
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || isBlockedHostname(parsed.hostname)) {
    return res.status(400).json({ error: 'Blocked or unsupported URL' });
  }

  const firecrawlKey = req.headers['x-firecrawl-key'] || process.env.FIRECRAWL_API_KEY || '';
  try {
    if (firecrawlKey) {
      const fcResp = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${firecrawlKey}`,
        },
        body: JSON.stringify({ url: parsed.toString(), formats: ['markdown'] }),
      });
      if (fcResp.ok) {
        const fcData = await fcResp.json();
        const markdown = fcData?.data?.markdown || '';
        if (markdown.trim()) {
          return res.status(200).json({
            url: parsed.toString(),
            title: fcData?.data?.metadata?.title || parsed.hostname,
            content: markdown.slice(0, 40000),
            method: 'firecrawl',
          });
        }
      }
    }

    const resp = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'DocChatBot/1.0' },
    });
    if (!resp.ok) {
      return res.status(502).json({ error: `Failed to fetch URL (HTTP ${resp.status})` });
    }
    const html = await resp.text();
    const extracted = htmlToReadableText(html);
    return res.status(200).json({
      url: parsed.toString(),
      title: extracted.title || parsed.hostname,
      content: extracted.content,
      method: 'builtin',
    });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Scrape failed' });
  }
}
