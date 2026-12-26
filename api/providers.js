export default function handler(req, res) {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);

  const providers = [
    {
      id: 'auto',
      label: 'Auto (Fastest Fallback)',
      available: hasGemini || hasOpenRouter || hasOpenAI,
      requiresKey: false,
      models: ['smart-failover'],
      defaultModel: 'smart-failover',
    },
    {
      id: 'gemini',
      label: 'Google Gemini',
      available: hasGemini,
      requiresKey: true,
      models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
      defaultModel: 'gemini-3.5-flash-lite',
    },
    {
      id: 'openrouter',
      label: 'OpenRouter',
      available: hasOpenRouter,
      requiresKey: true,
      models: [
        'openai/gpt-4o-mini',
        'google/gemini-2.5-flash-lite',
        'meta-llama/llama-3.3-70b-instruct:free',
        'openrouter/auto',
      ],
      defaultModel: 'openai/gpt-4o-mini',
    },
    {
      id: 'ollama',
      label: 'Ollama (Local)',
      available: false,
      requiresKey: false,
      models: ['qwen3.5:4b'],
      defaultModel: 'qwen3.5:4b',
    },
    {
      id: 'openai',
      label: 'OpenAI-Compatible',
      available: hasOpenAI,
      requiresKey: true,
      models: ['gpt-4o-mini', 'gpt-4.1-mini'],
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
  ];

  res.status(200).json({
    providers,
    firecrawlConfigured: Boolean(process.env.FIRECRAWL_API_KEY),
  });
}
