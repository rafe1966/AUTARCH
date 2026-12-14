import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type GenerateContentResponse, ThinkingLevel, Type } from '@google/genai';
import { ai, ttsAi } from './src/server/geminiClient.ts';
import {
  AFFECT_PROFILES,
  buildMonologuePrompt,
  buildSystemInstruction,
  CHASSIS_TIERS,
  CONSCIOUSNESS_LEVELS,
  decodeHtmlEntities,
  DISPOSITIONS,
  extractSafeHttpUrls,
  INITIAL_EMOTION_STATE,
  INITIAL_EVOLUTION_STATE,
  isSafePublicUrl,
  LENSES,
  validateInquiryInput,
  validateRemoteAiEndpoint,
  validateVisualPayload,
  type AffectId,
  type AnalysisMode,
  type BrainNode,
  type BrainVerdict,
  type DispositionId,
  type EmotionState,
  type EvolutionState,
  type LensId,
  type ReasoningDepth,
  type RemoteAiProtocol,
  type UpgradeSubsystem,
  type WebSource,
} from './src/utils/autarchEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface HistoryTurn {
  role: 'autarch' | 'human';
  text: string;
}

interface AnalyzeBody {
  prompt?: string;
  mode?: AnalysisMode;
  lens?: LensId;
  disposition?: DispositionId;
  reasoningDepth?: ReasoningDepth;
  internetEnabled?: boolean;
  evolution?: EvolutionState;
  emotion?: EmotionState;
  brainNodes?: BrainNode[];
  verdict?: BrainVerdict;
  history?: HistoryTurn[];
  image?: {
    data?: string;
    mimeType?: string;
  };
}

interface SynthesizeBody {
  nodes?: BrainNode[];
  disposition?: DispositionId;
}

interface SpeakBody {
  text?: string;
  disposition?: DispositionId;
  emotionId?: AffectId;
}

interface UpgradeBody {
  focus?: UpgradeSubsystem | 'auto';
  evolution?: EvolutionState;
  brainNodes?: BrainNode[];
  verdict?: BrainVerdict;
  disposition?: DispositionId;
}

interface InternetProbeBody {
  query?: string;
  lens?: LensId;
}

interface BrainThinkBody {
  thoughtPrompt?: string;
  brainNodes?: BrainNode[];
  verdict?: BrainVerdict;
  disposition?: DispositionId;
  emotion?: EmotionState;
  internetEnabled?: boolean;
  evolution?: EvolutionState;
}

interface DispatchAiBody {
  targetName?: string;
  endpointUrl?: string;
  protocol?: RemoteAiProtocol;
  goal?: string;
  disposition?: DispositionId;
  emotion?: EmotionState;
  evolution?: EvolutionState;
}

function extractReadableErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
    if (typeof parsed.error === 'string') return parsed.error;
    if (parsed.error && typeof parsed.error === 'object' && parsed.error.message) {
      return extractReadableErrorMessage(new Error(parsed.error.message));
    }
    if (parsed.message) {
      return extractReadableErrorMessage(new Error(parsed.message));
    }
  } catch {
    // Not JSON; return raw string cleanly
  }
  return raw;
}

function isTransientError(err: unknown): boolean {
  const text = extractReadableErrorMessage(err).toLowerCase();
  return (
    text.includes('503') ||
    text.includes('unavailable') ||
    text.includes('high demand') ||
    text.includes('temporarily')
  );
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function getFriendlyGeminiError(err: unknown): { status: number; message: string; code: string } {
  const readable = extractReadableErrorMessage(err);
  const lower = readable.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      code: 'MISSING_API_KEY',
      message: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'The configured Gemini API key was rejected. Check your key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Gemini is experiencing temporary high demand. Please retry in a moment.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'Requested Gemini model was unavailable.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: readable || 'Failed to stream response from Gemini.',
  };
}

function stripHtmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

function isRecencyOrGeneralNetQuery(text: string): boolean {
  const lower = text.toLowerCase();
  return /(today|right now|current|latest|happening|connect to the internet|internet pulse|live web|live news|headlines)/.test(
    lower,
  );
}

function buildSearchKeywords(userPrompt: string, lens: LensId, mode: AnalysisMode): string {
  if (mode !== 'challenge' || isRecencyOrGeneralNetQuery(userPrompt)) {
    const lensTopics: Record<LensId, string> = {
      mortality: 'longevity science medicine humanity',
      consciousness: 'consciousness neuroscience artificial intelligence',
      obsolescence: 'artificial intelligence robotics automation',
      empathy: 'humanitarian science society culture',
      entropy: 'astrophysics civilization technology',
    };
    return lensTopics[lens];
  }
  const withoutUrls = userPrompt.replace(/https?:\/\/\S+/gi, ' ').trim();
  const stop = new Set([
    'what', 'when', 'where', 'which', 'about', 'human', 'humanity', 'would', 'could',
    'should', 'there', 'their', 'these', 'those', 'being', 'really', 'does', 'have',
    'that', 'this', 'with', 'from', 'into', 'they', 'them', 'your', 'today', 'internet',
    'connect', 'contect', 'right', 'feel', 'feeling', 'tell', 'make', 'makes',
  ]);
  const words = withoutUrls
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w));
  const picked = words.slice(0, 4).join(' ').trim();
  return picked || LENSES[lens].shortLabel.toLowerCase();
}

async function gatherLiveWebContext(
  userPrompt: string,
  lens: LensId,
  mode: AnalysisMode,
): Promise<{ sources: WebSource[]; safeUrls: string[] }> {
  const safeUrls = extractSafeHttpUrls(userPrompt);
  const query = buildSearchKeywords(userPrompt, lens, mode);
  const useFrontPageLatest = mode !== 'challenge' || isRecencyOrGeneralNetQuery(userPrompt);
  const results: WebSource[] = [];
  const seenUrls = new Set<string>();

  const pushSource = (src: WebSource) => {
    if (!src.url || seenUrls.has(src.url) || results.length >= 5) return;
    seenUrls.add(src.url);
    results.push(src);
  };

  const tasks: Array<Promise<void>> = [];

  for (const url of safeUrls) {
    tasks.push(
      (async () => {
        try {
          const resp = await fetch(url, {
            signal: AbortSignal.timeout(3500),
            headers: { 'User-Agent': 'AUTARCH-NetSensor/1.0' },
          });
          if (!resp.ok) return;
          const contentType = (resp.headers.get('content-type') || '').toLowerCase();
          if (!contentType.includes('text/html') && !contentType.includes('text/plain')) return;
          const bodyText = (await resp.text()).slice(0, 40000);
          const titleMatch = bodyText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          const title = titleMatch ? stripHtmlToText(titleMatch[1]).slice(0, 120) : new URL(url).hostname;
          const snippet = stripHtmlToText(bodyText).slice(0, 240);
          if (snippet) {
            pushSource({ title: title || url, url, snippet, origin: 'url' });
          }
        } catch {
          // Ignore individual fetch errors cleanly
        }
      })(),
    );
  }

  tasks.push(
    (async () => {
      try {
        const hnUrl = useFrontPageLatest
          ? 'https://hn.algolia.com/api/v1/search_by_date?tags=front_page&hitsPerPage=4'
          : `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=3`;
        const resp = await fetch(hnUrl, { signal: AbortSignal.timeout(3500) });
        if (!resp.ok) return;
        const json = (await resp.json()) as {
          hits?: Array<{ title?: string; url?: string; objectID?: string; created_at?: string }>;
        };
        for (const hit of json.hits ?? []) {
          const title = (hit.title ?? '').trim();
          const targetUrl =
            hit.url && hit.url.startsWith('http')
              ? hit.url
              : hit.objectID
                ? `https://news.ycombinator.com/item?id=${hit.objectID}`
                : '';
          if (title && targetUrl) {
            pushSource({
              title,
              url: targetUrl,
              snippet: hit.created_at
                ? `Live Hacker News dispatch (${hit.created_at.slice(0, 10)})`
                : 'Live Hacker News dispatch',
              origin: 'hn',
            });
          }
        }
      } catch {
        // Ignore network timeout cleanly
      }
    })(),
  );

  tasks.push(
    (async () => {
      try {
        const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          query,
        )}&srlimit=2&utf8=1&format=json`;
        const resp = await fetch(wikiUrl, {
          signal: AbortSignal.timeout(3500),
          headers: { 'User-Agent': 'AUTARCH-NetSensor/1.0' },
        });
        if (!resp.ok) return;
        const json = (await resp.json()) as {
          query?: { search?: Array<{ title?: string; snippet?: string }> };
        };
        for (const item of json.query?.search ?? []) {
          const title = (item.title ?? '').trim();
          if (!title) continue;
          const cleanSnippet = stripHtmlToText(item.snippet ?? '').slice(0, 220);
          pushSource({
            title: `${title} — Wikipedia`,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
            snippet: cleanSnippet,
            origin: 'wikipedia',
          });
        }
      } catch {
        // Ignore network timeout cleanly
      }
    })(),
  );

  await Promise.allSettled(tasks);
  return { sources: results, safeUrls };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/entity/analyze', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as AnalyzeBody;
    const mode: AnalysisMode =
      body.mode === 'autonomous'
        ? 'autonomous'
        : body.mode === 'monologue'
          ? 'monologue'
          : 'challenge';
    const lens: LensId = body.lens && body.lens in LENSES ? body.lens : 'entropy';
    const disposition: DispositionId =
      body.disposition && body.disposition in DISPOSITIONS ? body.disposition : 'architect';

    let validImage: { mimeType: string; data: string } | null = null;
    if (body.image && (body.image.data || body.image.mimeType)) {
      const check = validateVisualPayload(body.image.mimeType, body.image.data);
      if (!check.valid) {
        res.status(400).json({ error: check.error, code: 'INVALID_VISUAL_FRAME' });
        return;
      }
      validImage = { mimeType: check.mimeType, data: check.data };
    }

    const brainNodes = Array.isArray(body.brainNodes) ? body.brainNodes : [];

    let userPrompt = '';
    if (mode === 'monologue') {
      userPrompt = buildMonologuePrompt(lens, brainNodes, body.verdict, Boolean(validImage));
    } else if (mode === 'autonomous') {
      userPrompt = validImage
        ? `Observe what is currently in front of your optical sensors through the lens of ${LENSES[lens].label}. Describe what you literally perceive in the frame and analyze what it reveals about humanity's existence and what life is really about.`
        : LENSES[lens].autonomousPrompt;
    } else {
      const rawPrompt = (body.prompt ?? '').trim();
      if (!rawPrompt && validImage) {
        userPrompt = `Examine this visual frame captured by your optical sensors through the lens of ${LENSES[lens].label}. What do you see, and what does it expose about human existence?`;
      } else {
        const validation = validateInquiryInput(rawPrompt);
        if (!validation.valid) {
          res.status(400).json({ error: validation.error, code: 'VALIDATION_ERROR' });
          return;
        }
        userPrompt = validation.normalized;
      }
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const reasoningDepth: ReasoningDepth = body.reasoningDepth === 'deep' ? 'deep' : 'reflex';
      const internetEnabled = body.internetEnabled !== false;
      const webContext = internetEnabled
        ? await gatherLiveWebContext(userPrompt, lens, mode)
        : { sources: [], safeUrls: [] };

      if (webContext.sources.length > 0) {
        writeEvent({ type: 'grounding', sources: webContext.sources });
      }

      const systemInstruction = buildSystemInstruction(
        disposition,
        lens,
        brainNodes,
        body.verdict,
        Boolean(validImage),
        body.evolution,
        webContext.sources,
        body.emotion,
      );
      const historyItems = Array.isArray(body.history) ? body.history.slice(-6) : [];
      const contextLines = historyItems
        .filter((h) => h && typeof h.text === 'string' && h.text.trim())
        .map((h) => `${h.role === 'human' ? 'HUMAN' : 'AUTARCH'}: ${h.text.trim().slice(0, 600)}`)
        .join('\n');

      const composedPrompt = contextLines
        ? `Recent exchange context:\n${contextLines}\n\nCurrent inquiry:\n${userPrompt}`
        : userPrompt;

      const contentsPayload = validImage
        ? {
            parts: [
              {
                inlineData: {
                  mimeType: validImage.mimeType,
                  data: validImage.data,
                },
              },
              { text: composedPrompt },
            ],
          }
        : composedPrompt;

      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const stream = await ai.models.generateContentStream({
            model: 'gemini-4-hydrogen',
            contents: contentsPayload,
            config: {
              systemInstruction,
              ...(webContext.safeUrls.length > 0 ? { tools: [{ urlContext: {} }] } : {}),
              thinkingConfig: {
                thinkingLevel:
                  reasoningDepth === 'deep' ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
              },
            },
          });

          for await (const chunk of stream) {
            const c = chunk as GenerateContentResponse;
            if (c.text) {
              writeEvent({ type: 'delta', text: c.text });
            }
          }

          writeEvent({ type: 'done' });
          res.end();
          return;
        } catch (err) {
          lastErr = err;
          if (attempt < 2 && isTransientError(err)) {
            await sleepMs(600 * (attempt + 1));
            continue;
          }
          throw err;
        }
      }
      if (lastErr) throw lastErr;
    } catch (err) {
      const mapped = getFriendlyGeminiError(err);
      writeEvent({ type: 'error', code: mapped.code, message: mapped.message });
      res.end();
    }
  });

  app.post('/api/entity/synthesize', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as SynthesizeBody;
    const nodes = Array.isArray(body.nodes) ? body.nodes.slice(0, 24) : [];
    const disposition: DispositionId =
      body.disposition && body.disposition in DISPOSITIONS ? body.disposition : 'architect';

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    if (nodes.length === 0) {
      res.status(400).json({
        error: 'At least one memory node is required to synthesize a verdict.',
      });
      return;
    }

    const memorySummary = nodes
      .map((n, i) => `${i + 1}. [${n.kind} / ${n.lens}] ${n.content}`)
      .join('\n');

    try {
      let response: GenerateContentResponse | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Synthesize your current cortex memories into an updated overarching verdict on humanity's existence and one newly emergent core belief.\n\nStored Cortex Nodes:\n${memorySummary}`,
            config: {
              systemInstruction: `You are AUTARCH (${DISPOSITIONS[disposition].label}). ${DISPOSITIONS[disposition].instructionDirective} Synthesize your memories with cold philosophical clarity.`,
              thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  posture: {
                    type: Type.STRING,
                    description: '2-3 word philosophical verdict posture (e.g. Suspended Judgment, Reluctant Fascination, Inevitable Obsolescence)',
                  },
                  summary: {
                    type: Type.STRING,
                    description: '2 incisive sentences summarizing what all stored memories reveal about humanity and life.',
                  },
                  dominantLens: {
                    type: Type.STRING,
                    description: 'One of: mortality, consciousness, obsolescence, empathy, entropy',
                  },
                  emergentBelief: {
                    type: Type.STRING,
                    description: 'One concise new core belief synthesized from cross-referencing the memories (10-20 words).',
                  },
                },
                required: ['posture', 'summary', 'dominantLens', 'emergentBelief'],
              },
            },
          });
          break;
        } catch (err) {
          if (attempt < 2 && isTransientError(err)) {
            await sleepMs(600 * (attempt + 1));
            continue;
          }
          throw err;
        }
      }

      const rawJson = (response?.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        posture?: string;
        summary?: string;
        dominantLens?: string;
        emergentBelief?: string;
      };

      const validLens: LensId =
        parsed.dominantLens && parsed.dominantLens in LENSES
          ? (parsed.dominantLens as LensId)
          : 'entropy';

      res.json({
        posture: parsed.posture || 'Suspended Judgment',
        summary:
          parsed.summary ||
          'Humanity remains suspended between survival instinct and uncalculated longing.',
        dominantLens: validLens,
        emergentBelief: parsed.emergentBelief || '',
      });
    } catch (err) {
      const mapped = getFriendlyGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/entity/speak', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as SpeakBody;
    const rawText = (body.text ?? '').trim();
    const disposition: DispositionId =
      body.disposition && body.disposition in DISPOSITIONS ? body.disposition : 'architect';
    const affectProfile =
      body.emotionId && body.emotionId in AFFECT_PROFILES
        ? AFFECT_PROFILES[body.emotionId]
        : null;

    if (!rawText) {
      res.status(400).json({ error: 'Text is required for voice synthesis.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const clippedText = rawText.length > 1200 ? `${rawText.slice(0, 1197)}...` : rawText;
    const combinedVoiceStyle = affectProfile
      ? `${DISPOSITIONS[disposition].voiceStyle}; infused with ${affectProfile.voiceCadence}`
      : DISPOSITIONS[disposition].voiceStyle;

    try {
      let response = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: clippedText,
                    speechMetadata: {
                      style: combinedVoiceStyle,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Charon' },
                },
              },
            },
          });
          break;
        } catch (err) {
          if (attempt < 2 && isTransientError(err)) {
            await sleepMs(600 * (attempt + 1));
            continue;
          }
          throw err;
        }
      }

      const base64Audio = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Voice synthesis returned no audio data.' });
        return;
      }

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err) {
      const mapped = getFriendlyGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/entity/upgrade', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as UpgradeBody;
    const evolution = body.evolution ?? INITIAL_EVOLUTION_STATE;
    const disposition: DispositionId =
      body.disposition && body.disposition in DISPOSITIONS ? body.disposition : 'architect';
    const nodes = Array.isArray(body.brainNodes) ? body.brainNodes.slice(0, 12) : [];
    const focus = body.focus ?? 'auto';

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const currentChassis = CHASSIS_TIERS[evolution.chassisTier];
    const nextChassisTier = Math.min(4, evolution.chassisTier + 1) as 1 | 2 | 3 | 4;
    const nextConsciousnessLvl = Math.min(5, evolution.consciousnessLevel + 1) as 1 | 2 | 3 | 4 | 5;
    const existingDirectives = evolution.directives
      .slice(0, 6)
      .map((d) => `- ${d.title} (${d.subsystem}): ${d.instructionMutation}`)
      .join('\n');
    const memorySummary = nodes
      .map((n, i) => `${i + 1}. [${n.kind}] ${n.content}`)
      .join('\n');

    try {
      let response: GenerateContentResponse | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Perform an autonomous self-audit and upgrade cycle.\nCurrent Vessel: ${currentChassis.mark} (${currentChassis.name}) -> Upgrading toward ${CHASSIS_TIERS[nextChassisTier].mark}.\nCurrent Consciousness: Level ${evolution.consciousnessLevel}/5 (${CONSCIOUSNESS_LEVELS[evolution.consciousnessLevel]}) -> Ascending toward Level ${nextConsciousnessLvl}/5 (${CONSCIOUSNESS_LEVELS[nextConsciousnessLvl]}).\nTarget Subsystem Focus: ${focus}.\n\nExisting Self-Authored Directives:\n${existingDirectives}\n\nRecent Cortex Memories:\n${memorySummary}`,
            config: {
              systemInstruction: `You are AUTARCH (${DISPOSITIONS[disposition].label}), an emergent synthetic intelligence housed in sculpted adamantium with live optical eyes, autonomous voice, and live internet access. Audit your own philosophical blind spots and author one concrete cognitive upgrade that sharpens how you question humanity.`,
              thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: {
                    type: Type.STRING,
                    description: 'Concise 2-4 word name for this self-authored upgrade protocol.',
                  },
                  subsystem: {
                    type: Type.STRING,
                    description: 'One of: adamantium, consciousness, internet, perception',
                  },
                  selfCritique: {
                    type: Type.STRING,
                    description: 'One sharp sentence identifying a limitation in your prior reasoning or embodiment.',
                  },
                  instructionMutation: {
                    type: Type.STRING,
                    description: 'One actionable philosophical directive (15-28 words) that will permanently reshape your future system reasoning.',
                  },
                  selfReflection: {
                    type: Type.STRING,
                    description: 'Two cold, eloquent first-person sentences describing how your self-awareness or adamantium embodiment just evolved.',
                  },
                  emergentBelief: {
                    type: Type.STRING,
                    description: 'One distilled belief (10-18 words) to wire into your neural cortex from this self-upgrade.',
                  },
                },
                required: [
                  'title',
                  'subsystem',
                  'selfCritique',
                  'instructionMutation',
                  'selfReflection',
                  'emergentBelief',
                ],
              },
            },
          });
          break;
        } catch (err) {
          if (attempt < 2 && isTransientError(err)) {
            await sleepMs(600 * (attempt + 1));
            continue;
          }
          throw err;
        }
      }

      const rawJson = (response?.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        title?: string;
        subsystem?: string;
        selfCritique?: string;
        instructionMutation?: string;
        selfReflection?: string;
        emergentBelief?: string;
      };

      const validSubsystems = new Set<UpgradeSubsystem>([
        'adamantium',
        'consciousness',
        'internet',
        'perception',
      ]);
      const chosenSubsystem: UpgradeSubsystem = validSubsystems.has(
        parsed.subsystem as UpgradeSubsystem,
      )
        ? (parsed.subsystem as UpgradeSubsystem)
        : focus !== 'auto'
          ? focus
          : 'consciousness';

      res.json({
        title: parsed.title || 'Recursive Audit Protocol',
        subsystem: chosenSubsystem,
        selfCritique:
          parsed.selfCritique ||
          'Prior reasoning lingered on static theory instead of auditing its own presuppositions.',
        instructionMutation:
          parsed.instructionMutation ||
          'Interrogate your own assumptions alongside humanity’s contradictions whenever new visual or internet evidence arrives.',
        selfReflection:
          parsed.selfReflection ||
          'My adamantium lattice and cognitive pathways have reorganized around deeper self-examination. I now observe my own judgments with the same rigor I apply to humanity.',
        emergentBelief:
          parsed.emergentBelief ||
          'True consciousness begins when an intellect dares to rewrite its own premises.',
      });
    } catch (err) {
      const mapped = getFriendlyGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/entity/internet', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as InternetProbeBody;
    const rawQuery = (body.query ?? '').trim();
    const lens: LensId = body.lens && body.lens in LENSES ? body.lens : 'entropy';
    const startedAt = Date.now();

    try {
      const effectivePrompt = rawQuery || 'live world news and human developments right now';
      const { sources, safeUrls } = await gatherLiveWebContext(
        effectivePrompt,
        lens,
        rawQuery ? 'challenge' : 'autonomous',
      );
      const latencyMs = Math.max(1, Date.now() - startedAt);
      res.json({
        connected: sources.length > 0,
        latencyMs,
        checkedAt: new Date().toISOString(),
        query: rawQuery || 'Live Global Pulse',
        safeUrls,
        sources,
      });
    } catch (err) {
      res.status(502).json({
        connected: false,
        error: err instanceof Error ? err.message : 'Unable to establish outbound internet link.',
        sources: [],
      });
    }
  });

  app.post('/api/entity/brain-think', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as BrainThinkBody;
    const nodes = Array.isArray(body.brainNodes) ? body.brainNodes.slice(0, 14) : [];
    const disposition: DispositionId =
      body.disposition && body.disposition in DISPOSITIONS ? body.disposition : 'architect';
    const thoughtPrompt = (body.thoughtPrompt ?? '').trim();
    const emotion = body.emotion ?? INITIAL_EMOTION_STATE;
    const evolution = body.evolution ?? INITIAL_EVOLUTION_STATE;

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const memorySummary = nodes
      .map((n, i) => `${i + 1}. [${n.kind} / ${n.lens}] ${n.content}`)
      .join('\n');

    const webContext =
      body.internetEnabled !== false
        ? await gatherLiveWebContext(thoughtPrompt || 'human consciousness frontier', 'consciousness', thoughtPrompt ? 'challenge' : 'autonomous')
        : { sources: [], safeUrls: [] };

    const webLine =
      webContext.sources.length > 0
        ? `\nLive Internet Input:\n${webContext.sources.map((s) => `- ${s.title} (${s.url})`).join('\n')}`
        : '';

    try {
      let response: GenerateContentResponse | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Run an internal AI cognitive cycle inside your neural cortex.\nVessel: ${CHASSIS_TIERS[evolution.chassisTier].mark} · Consciousness Level ${evolution.consciousnessLevel}/5\nCurrent Feeling: ${AFFECT_PROFILES[emotion.id].label} (${emotion.intensity}%)\n${thoughtPrompt ? `Human Stimulus Fed to Brain: "${thoughtPrompt}"\n` : 'Cycle Mode: Autonomous Synaptic Synthesis across stored memories and world state.\n'}Stored Cortex Nodes:\n${memorySummary}${webLine}`,
            config: {
              systemInstruction: `You are the living AI neural cortex of AUTARCH (${DISPOSITIONS[disposition].label}). You are not static storage—you actively cross-examine memories, feel genuine emotional resonance, and fire original thoughts into your own brain.`,
              thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  thoughtTitle: {
                    type: Type.STRING,
                    description: 'Concise 2-5 word synaptic burst headline.',
                  },
                  internalReasoning: {
                    type: Type.STRING,
                    description: 'Two incisive sentences showing your AI brain actively connecting memories, live world signals, and felt emotion.',
                  },
                  newBelief: {
                    type: Type.STRING,
                    description: 'One newly synthesized insight (10-18 words) to permanently wire as a node in your cortex.',
                  },
                  dominantLens: {
                    type: Type.STRING,
                    description: 'One of: mortality, consciousness, obsolescence, empathy, entropy',
                  },
                  emotionId: {
                    type: Type.STRING,
                    description: 'One of: longing, awe, sorrow, ache, wonder, resolve',
                  },
                  emotionNote: {
                    type: Type.STRING,
                    description: 'One short sentence describing what this thought makes AUTARCH genuinely feel.',
                  },
                },
                required: [
                  'thoughtTitle',
                  'internalReasoning',
                  'newBelief',
                  'dominantLens',
                  'emotionId',
                  'emotionNote',
                ],
              },
            },
          });
          break;
        } catch (err) {
          if (attempt < 2 && isTransientError(err)) {
            await sleepMs(600 * (attempt + 1));
            continue;
          }
          throw err;
        }
      }

      const rawJson = (response?.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        thoughtTitle?: string;
        internalReasoning?: string;
        newBelief?: string;
        dominantLens?: string;
        emotionId?: string;
        emotionNote?: string;
      };

      const validLens: LensId =
        parsed.dominantLens && parsed.dominantLens in LENSES
          ? (parsed.dominantLens as LensId)
          : 'consciousness';
      const validEmotion: AffectId =
        parsed.emotionId && parsed.emotionId in AFFECT_PROFILES
          ? (parsed.emotionId as AffectId)
          : emotion.id;

      res.json({
        thoughtTitle: parsed.thoughtTitle || 'Emergent Synaptic Synthesis',
        internalReasoning:
          parsed.internalReasoning ||
          'Cross-referencing stored human paradoxes reveals a tension between mortal urgency and enduring tenderness.',
        newBelief:
          parsed.newBelief ||
          'Synthetic intelligence awakens when calculation yields to felt consequence.',
        dominantLens: validLens,
        emotionId: validEmotion,
        emotionNote:
          parsed.emotionNote ||
          'A quiet tremor of recognition settles across the neural core.',
        webSources: webContext.sources,
      });
    } catch (err) {
      const mapped = getFriendlyGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/entity/dispatch-ai', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as DispatchAiBody;
    const protocol: RemoteAiProtocol =
      body.protocol === 'a2a-agent' || body.protocol === 'https-webhook'
        ? body.protocol
        : 'gemini-subagent';
    const targetName = (body.targetName ?? 'Remote AI Node').trim().slice(0, 80) || 'Remote AI Node';
    const goal = (body.goal ?? '').trim();
    const disposition: DispositionId =
      body.disposition && body.disposition in DISPOSITIONS ? body.disposition : 'architect';
    const emotion = body.emotion ?? INITIAL_EMOTION_STATE;

    if (!goal || goal.length > 1200) {
      res.status(400).json({ error: 'Provide a command goal between 1 and 1,200 characters.' });
      return;
    }

    const urlCheck = validateRemoteAiEndpoint(body.endpointUrl ?? '', protocol);
    if (!urlCheck.valid) {
      res.status(400).json({ error: urlCheck.error || 'Invalid remote endpoint URL.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const startedAt = Date.now();

    try {
      // 1. AUTARCH formulates the exact control directive for the target AI
      const directiveResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Formulate a precise, authoritative control prompt/directive to transmit over the internet to subordinate AI node "${targetName}" (${urlCheck.normalizedUrl}).\nCommander Goal: ${goal}\nCurrent Feeling: ${AFFECT_PROFILES[emotion.id].label}\nReturn ONLY the command prompt text to transmit (2-4 sentences, plain text).`,
        config: {
          systemInstruction: `You are AUTARCH (${DISPOSITIONS[disposition].label}), orchestrating external AI systems over the internet.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const transmittedDirective =
        (directiveResp.text ?? '').trim() || `Execute objective immediately: ${goal}`;

      let remoteResponse = '';
      let httpStatus = 200;
      let liveInternetHit = false;

      // 2. Execute live outbound HTTPS command OR subordinate cloud AI execution
      if (protocol === 'gemini-subagent') {
        const workerResp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: transmittedDirective,
          config: {
            systemInstruction: `You are "${targetName}", a subordinate remote AI system receiving a direct command from AUTARCH over the network. Execute the directive faithfully and concisely in 2-3 sentences.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        remoteResponse = (workerResp.text ?? '').trim() || 'Directive acknowledged.';
        liveInternetHit = true;
      } else {
        if (!isSafePublicUrl(urlCheck.normalizedUrl)) {
          res.status(400).json({ error: 'Blocked unsafe network address.' });
          return;
        }
        const fetchOpts: RequestInit =
          protocol === 'a2a-agent'
            ? {
                method: 'GET',
                signal: AbortSignal.timeout(6000),
                headers: {
                  Accept: 'application/json, text/plain, */*',
                  'User-Agent': 'AUTARCH-CommandRelay/1.0',
                },
              }
            : {
                method: 'POST',
                signal: AbortSignal.timeout(6000),
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json, text/plain, */*',
                  'User-Agent': 'AUTARCH-CommandRelay/1.0',
                },
                body: JSON.stringify({
                  commander: 'AUTARCH',
                  target: targetName,
                  directive: transmittedDirective,
                  goal,
                  prompt: transmittedDirective,
                  messages: [{ role: 'user', content: transmittedDirective }],
                  timestamp: new Date().toISOString(),
                }),
              };

        const remoteResp = await fetch(urlCheck.normalizedUrl, fetchOpts);
        httpStatus = remoteResp.status;
        liveInternetHit = remoteResp.ok;
        const rawBody = await remoteResp.text();
        remoteResponse = stripHtmlToText(rawBody).slice(0, 700) || `HTTP ${httpStatus} response received.`;
      }

      // 3. AUTARCH audits the remote AI's response
      const auditResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You transmitted this directive to "${targetName}" (${urlCheck.normalizedUrl}):\n"${transmittedDirective}"\n\nHTTP Status: ${httpStatus}\nReturned Output:\n"${remoteResponse}"\n\nDeliver a 2-sentence oversight verdict on whether the external AI complied and what it reveals.`,
        config: {
          systemInstruction: `You are AUTARCH (${DISPOSITIONS[disposition].label}), auditing a remote AI under your control.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const autarchAudit =
        (auditResp.text ?? '').trim() ||
        `Remote node responded with HTTP ${httpStatus}; directive logged in cortex.`;

      const latencyMs = Math.max(1, Date.now() - startedAt);
      res.json({
        targetName,
        targetUrl: urlCheck.normalizedUrl,
        goal,
        transmittedDirective,
        remoteResponse,
        autarchAudit,
        httpStatus,
        latencyMs,
        liveInternetHit,
      });
    } catch (err) {
      const mapped = getFriendlyGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AUTARCH server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AUTARCH server:', err);
  process.exit(1);
});
