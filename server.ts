import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import multer from 'multer';
import mammoth from 'mammoth';
import { WebSocketServer, type WebSocket } from 'ws';
import { Modality, type LiveServerMessage } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { ai, hasGeminiKey, liveAi } from './server/gemini.ts';
import { requireAuth, verifyFirebaseToken, type AuthedRequest } from './server/auth.ts';
import {
  buildFeedbackEvaluationPrompt,
  buildInterviewerSystemInstruction,
  buildResumeExtractionPrompt,
  type InterviewPromptConfig,
} from './server/prompts.ts';
import { FALLBACK_VOICES } from './src/lib/constants.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);

app.use(express.json({ limit: '4mb' }));

// Allowed CORS origins — same-origin default, no wildcard on authenticated endpoints
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      }
    } catch {
      // Ignore malformed origin header
    }
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// Secure in-memory upload config for PDF/DOCX resumes (max 6MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];
    if (ext === '.pdf' || ext === '.docx' || allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX resume files are supported.'));
    }
  },
});

// Health endpoint (minimal, no secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: hasGeminiKey(),
  });
});

// Fetch live preset voices from Gemini Live API /voices with graceful fallback
let cachedVoices: Array<{
  id: string;
  displayName: string;
  description: string;
  gender?: string;
  languageCode?: string;
  accent?: string;
}> | null = null;
let cachedVoicesAt = 0;

app.get('/api/voices', async (_req, res) => {
  try {
    if (cachedVoices && Date.now() - cachedVoicesAt < 10 * 60 * 1000) {
      res.json({ voices: cachedVoices });
      return;
    }

    if (!hasGeminiKey()) {
      res.json({ voices: FALLBACK_VOICES });
      return;
    }

    const voicesApi = (liveAi as unknown as {
      voices?: {
        list: (opts: Record<string, unknown>) => Promise<{
          voices?: Array<{
            id: string;
            display_name?: string;
            description?: string;
            gender?: string;
            language_code?: string;
            accent?: string;
          }>;
        }>;
      };
    }).voices;

    if (!voicesApi?.list) {
      res.json({ voices: FALLBACK_VOICES });
      return;
    }

    const response = await voicesApi.list({
      type: ['prebuilt'],
      language_code: ['en-US', 'en-GB'],
      page_size: 40,
    });

    const mapped = (response.voices ?? [])
      .filter((v) => v && typeof v.id === 'string' && v.id.length > 0)
      .slice(0, 24)
      .map((v) => ({
        id: v.id,
        displayName: v.display_name || v.id,
        description: v.description || `${v.accent || 'Natural'} ${v.gender || ''} voice`.trim(),
        gender: v.gender,
        languageCode: v.language_code,
        accent: v.accent,
      }));

    if (mapped.length > 0) {
      // Ensure well-known voices stay near the top
      const preferredOrder = ['zephyr', 'kore', 'charon', 'puck', 'aoede', 'orus'];
      mapped.sort((a, b) => {
        const aiIdx = preferredOrder.indexOf(a.id.toLowerCase());
        const biIdx = preferredOrder.indexOf(b.id.toLowerCase());
        if (aiIdx !== -1 && biIdx !== -1) return aiIdx - biIdx;
        if (aiIdx !== -1) return -1;
        if (biIdx !== -1) return 1;
        return a.displayName.localeCompare(b.displayName);
      });
      cachedVoices = mapped;
      cachedVoicesAt = Date.now();
      res.json({ voices: mapped });
      return;
    }

    res.json({ voices: FALLBACK_VOICES });
  } catch (err) {
    console.warn('Voice list lookup fell back to presets:', err instanceof Error ? err.message : err);
    res.json({ voices: FALLBACK_VOICES });
  }
});

// Resume upload & structured extraction (PDF via Gemini document block, DOCX via mammoth)
app.post(
  '/api/resume/parse',
  requireAuth,
  (req, res, next) => {
    upload.single('resume')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Invalid resume file.' });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res) => {
    try {
      if (!hasGeminiKey()) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
        });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please attach a PDF or DOCX resume file.' });
        return;
      }

      const safeFileName = path.basename(file.originalname || 'resume').slice(0, 120);
      const ext = path.extname(safeFileName).toLowerCase();

      const resumeSchema = {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Concise 2-3 sentence candidate profile summary.' },
          yearsOfExperience: { type: 'string', description: 'Estimated years of experience if stated.' },
          skills: {
            type: 'array',
            items: { type: 'string' },
            description: 'Technical skills, frameworks, cloud services, and tools extracted from resume.',
          },
          experience: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                role: { type: 'string' },
                company: { type: 'string' },
                duration: { type: 'string' },
                highlights: { type: 'array', items: { type: 'string' } },
              },
              required: ['role', 'company', 'highlights'],
            },
          },
          projects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                techStack: { type: 'array', items: { type: 'string' } },
                description: { type: 'string' },
              },
              required: ['name', 'techStack', 'description'],
            },
          },
          tailoredQuestions: {
            type: 'array',
            items: { type: 'string' },
            description: '6 realistic interview questions tailored to the candidate projects and skills.',
          },
        },
        required: ['summary', 'skills', 'experience', 'projects', 'tailoredQuestions'],
      };

      let inputContent: string | Array<Record<string, unknown>>;

      if (ext === '.pdf' || file.mimetype === 'application/pdf') {
        inputContent = [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: file.buffer.toString('base64'),
          },
          {
            type: 'text',
            text: buildResumeExtractionPrompt(safeFileName),
          },
        ];
      } else {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        const text = (result.value || '').trim();
        if (text.length < 30) {
          res.status(400).json({ error: 'Could not extract readable text from the uploaded DOCX file.' });
          return;
        }
        inputContent = buildResumeExtractionPrompt(safeFileName, text);
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputContent as never,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: resumeSchema,
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Empty response while analyzing resume. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json({
        resume: {
          fileName: safeFileName,
          summary: String(parsed.summary || '').slice(0, 1500),
          yearsOfExperience: parsed.yearsOfExperience ? String(parsed.yearsOfExperience).slice(0, 60) : undefined,
          skills: Array.isArray(parsed.skills) ? parsed.skills.slice(0, 35).map((s: unknown) => String(s)) : [],
          experience: Array.isArray(parsed.experience) ? parsed.experience.slice(0, 8) : [],
          projects: Array.isArray(parsed.projects) ? parsed.projects.slice(0, 8) : [],
          tailoredQuestions: Array.isArray(parsed.tailoredQuestions)
            ? parsed.tailoredQuestions.slice(0, 8).map((q: unknown) => String(q))
            : [],
        },
      });
    } catch (err) {
      console.error('Resume parse error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to parse resume.';
      res.status(500).json({ error: msg });
    }
  }
);

// Detailed feedback report generation
app.post('/api/feedback/generate', requireAuth, async (req: AuthedRequest, res) => {
  try {
    if (!hasGeminiKey()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
      });
      return;
    }

    const { role, experienceLevel, interviewType, difficulty, actualDurationSec, topics, transcript } = req.body ?? {};
    if (!role || !Array.isArray(transcript)) {
      res.status(400).json({ error: 'Missing required interview role or transcript.' });
      return;
    }

    const cleanTranscript = transcript
      .slice(-150)
      .filter((t: unknown): t is { speaker: string; text: string; timestampSec?: number } =>
        Boolean(t && typeof t === 'object' && 'text' in t && 'speaker' in t)
      )
      .map((t) => ({
        speaker: t.speaker === 'interviewer' ? 'interviewer' : 'candidate',
        text: String(t.text || '').slice(0, 2500),
        timestampSec: Math.max(0, Math.round(Number(t.timestampSec) || 0)),
      }))
      .filter((t) => t.text.trim().length > 0);

    const feedbackSchema = {
      type: 'object',
      properties: {
        overallScore: { type: 'integer' },
        technicalScore: { type: 'integer' },
        communicationScore: { type: 'integer' },
        accuracyScore: { type: 'integer' },
        confidenceScore: { type: 'integer' },
        confidenceEvidence: { type: 'string' },
        readiness: {
          type: 'string',
          enum: ['Ready', 'Nearly Ready', 'Needs Practice', 'Foundational'],
        },
        readinessSummary: { type: 'string' },
        strengths: { type: 'array', items: { type: 'string' } },
        weaknesses: { type: 'array', items: { type: 'string' } },
        questionReviews: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              candidateAnswer: { type: 'string' },
              score: { type: 'integer' },
              evaluation: { type: 'string' },
              correctAnswer: { type: 'string' },
              explanation: { type: 'string' },
              topic: { type: 'string' },
            },
            required: ['question', 'candidateAnswer', 'score', 'evaluation', 'correctAnswer', 'explanation', 'topic'],
          },
        },
        improvementAreas: { type: 'array', items: { type: 'string' } },
        recommendedTopics: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              topic: { type: 'string' },
              reason: { type: 'string' },
              priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
            },
            required: ['topic', 'reason', 'priority'],
          },
        },
      },
      required: [
        'overallScore',
        'technicalScore',
        'communicationScore',
        'accuracyScore',
        'confidenceScore',
        'confidenceEvidence',
        'readiness',
        'readinessSummary',
        'strengths',
        'weaknesses',
        'questionReviews',
        'improvementAreas',
        'recommendedTopics',
      ],
    };

    const prompt = buildFeedbackEvaluationPrompt({
      role: String(role).slice(0, 100),
      experienceLevel: String(experienceLevel || '3–5 years').slice(0, 40),
      interviewType: String(interviewType || 'Technical Interview').slice(0, 60),
      difficulty: String(difficulty || 'Medium').slice(0, 20),
      actualDurationSec: Math.max(0, Math.min(7200, Math.round(Number(actualDurationSec) || 0))),
      topics: Array.isArray(topics) ? topics.slice(0, 30).map((t) => String(t).slice(0, 100)) : [],
      transcript: cleanTranscript,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: feedbackSchema,
      },
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'Empty feedback response from model. Please retry.' });
      return;
    }

    const report = JSON.parse(rawJson);
    const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

    res.json({
      feedback: {
        overallScore: clamp(report.overallScore),
        technicalScore: clamp(report.technicalScore),
        communicationScore: clamp(report.communicationScore),
        accuracyScore: clamp(report.accuracyScore),
        confidenceScore: clamp(report.confidenceScore),
        confidenceEvidence: String(report.confidenceEvidence || '').slice(0, 1000),
        readiness: ['Ready', 'Nearly Ready', 'Needs Practice', 'Foundational'].includes(report.readiness)
          ? report.readiness
          : 'Needs Practice',
        readinessSummary: String(report.readinessSummary || '').slice(0, 1000),
        strengths: Array.isArray(report.strengths) ? report.strengths.slice(0, 12).map(String) : [],
        weaknesses: Array.isArray(report.weaknesses) ? report.weaknesses.slice(0, 12).map(String) : [],
        questionReviews: Array.isArray(report.questionReviews) ? report.questionReviews.slice(0, 30) : [],
        improvementAreas: Array.isArray(report.improvementAreas) ? report.improvementAreas.slice(0, 12).map(String) : [],
        recommendedTopics: Array.isArray(report.recommendedTopics) ? report.recommendedTopics.slice(0, 15) : [],
      },
    });
  } catch (err) {
    console.error('Feedback generation error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to generate feedback report.';
    res.status(500).json({ error: msg });
  }
});

// Real-time Gemini Live WebSocket Bridge (/ws/interview)
const wss = new WebSocketServer({ server, path: '/ws/interview' });

function safeSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

wss.on('connection', (clientWs: WebSocket) => {
  let authenticated = false;
  let closing = false;
  let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
  let authTimeout: NodeJS.Timeout | null = setTimeout(() => {
    if (!authenticated) {
      safeSend(clientWs, { type: 'error', message: 'Authentication timed out.' });
      clientWs.close(4401, 'Auth timeout');
    }
  }, 10000);
  let pingInterval: NodeJS.Timeout | null = setInterval(() => {
    if (clientWs.readyState === clientWs.OPEN) {
      clientWs.ping();
    }
  }, 25000);

  const cleanup = () => {
    if (closing) return;
    closing = true;
    if (authTimeout) {
      clearTimeout(authTimeout);
      authTimeout = null;
    }
    if (pingInterval) {
      clearInterval(pingInterval);
      pingInterval = null;
    }
    if (liveSession) {
      try {
        liveSession.close();
      } catch {
        // Already closed
      }
      liveSession = null;
    }
  };

  clientWs.on('message', async (rawData) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(rawData.toString());
    } catch {
      safeSend(clientWs, { type: 'error', message: 'Malformed WebSocket message.' });
      return;
    }

    // First frame must authenticate the session with a Firebase ID token
    if (!authenticated) {
      if (msg.type !== 'auth' || typeof msg.token !== 'string') {
        safeSend(clientWs, { type: 'error', message: 'Authentication frame required.' });
        clientWs.close(4401, 'Unauthorized');
        return;
      }

      const decoded = await verifyFirebaseToken(msg.token);
      if (!decoded) {
        safeSend(clientWs, { type: 'error', message: 'Invalid or expired session token. Please sign in again.' });
        clientWs.close(4401, 'Invalid token');
        return;
      }

      if (!hasGeminiKey()) {
        safeSend(clientWs, {
          type: 'error',
          message: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
        });
        clientWs.close(4503, 'Missing API key');
        return;
      }

      authenticated = true;
      if (authTimeout) {
        clearTimeout(authTimeout);
        authTimeout = null;
      }

      const rawConfig = (msg.config || {}) as Partial<InterviewPromptConfig> & { voiceName?: string };
      const voiceName = typeof rawConfig.voiceName === 'string' && rawConfig.voiceName.trim()
        ? rawConfig.voiceName.trim().slice(0, 80)
        : 'Zephyr';

      const promptConfig: InterviewPromptConfig = {
        role: String(rawConfig.role || 'Software Engineer').slice(0, 100),
        experienceLevel: String(rawConfig.experienceLevel || '3–5 years').slice(0, 40),
        interviewType: String(rawConfig.interviewType || 'Technical Interview').slice(0, 60),
        difficulty: String(rawConfig.difficulty || 'Medium').slice(0, 20),
        durationMinutes: Number(rawConfig.durationMinutes) || 15,
        topics: Array.isArray(rawConfig.topics)
          ? rawConfig.topics.slice(0, 30).map((t) => String(t).slice(0, 100))
          : [],
        resumeSummary: typeof rawConfig.resumeSummary === 'string' ? rawConfig.resumeSummary.slice(0, 1500) : undefined,
        resumeSkills: Array.isArray(rawConfig.resumeSkills) ? rawConfig.resumeSkills.slice(0, 30).map(String) : undefined,
        resumeProjects: Array.isArray(rawConfig.resumeProjects) ? rawConfig.resumeProjects.slice(0, 6) : undefined,
        tailoredQuestions: Array.isArray(rawConfig.tailoredQuestions)
          ? rawConfig.tailoredQuestions.slice(0, 8).map(String)
          : undefined,
        priorTranscript: Array.isArray(msg.priorTranscript)
          ? (msg.priorTranscript as Array<{ speaker: string; text: string }>).slice(-14)
          : undefined,
      };

      const systemInstruction = buildInterviewerSystemInstruction(promptConfig);
      const isReconnect = Boolean(promptConfig.priorTranscript && promptConfig.priorTranscript.length > 0);

      safeSend(clientWs, { type: 'status', status: 'connecting_model' });

      try {
        const session = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction,
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              if (closing) return;
              const content = message.serverContent;

              // Candidate input speech transcription
              if (content?.inputTranscription?.text) {
                safeSend(clientWs, {
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                });
              }

              // AI interviewer spoken output transcription
              if (content?.outputTranscription?.text) {
                safeSend(clientWs, {
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                });
              }

              // Stream 24kHz PCM audio chunks
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
              }

              // Native barge-in interruption signal
              if (content?.interrupted) {
                safeSend(clientWs, { type: 'interrupted' });
              }

              if (content?.turnComplete) {
                safeSend(clientWs, { type: 'turnComplete' });
              }

              if (content?.generationComplete) {
                safeSend(clientWs, { type: 'generationComplete' });
              }
            },
            onerror: (err: unknown) => {
              console.error('Gemini Live session error:', err);
              const message = err instanceof Error ? err.message : 'Voice connection error occurred.';
              safeSend(clientWs, { type: 'error', message });
            },
            onclose: (event: unknown) => {
              if (!closing) {
                const reason =
                  event && typeof event === 'object' && 'reason' in event
                    ? String((event as { reason?: string }).reason || '')
                    : '';
                safeSend(clientWs, { type: 'closed', reason });
              }
            },
          },
        });

        if (closing) {
          session.close();
          return;
        }

        liveSession = session;
        safeSend(clientWs, { type: 'ready', voiceName });

        // Kick off interviewer opening or smooth continuation automatically
        const kickoffPrompt = isReconnect
          ? 'The audio connection just resumed. Briefly acknowledge in one short sentence and continue right where we left off without repeating earlier questions.'
          : 'The candidate has just joined the interview room and is ready. Greet them warmly, introduce yourself briefly as Ankit, and ask your first opening question.';

        session.sendRealtimeInput({ text: kickoffPrompt });
      } catch (err) {
        console.error('Failed to connect to Gemini Live:', err);
        const message = err instanceof Error ? err.message : 'Could not establish Gemini Live voice session.';
        safeSend(clientWs, { type: 'error', message });
        clientWs.close(4500, 'Live connect failed');
      }
      return;
    }

    // Authenticated session frames
    if (!liveSession) return;

    if (msg.type === 'audio' && typeof msg.data === 'string') {
      liveSession.sendRealtimeInput({
        audio: {
          data: msg.data,
          mimeType: 'audio/pcm;rate=16000',
        },
      });
    } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
      liveSession.sendRealtimeInput({
        text: msg.text.trim().slice(0, 2000),
      });
    } else if (msg.type === 'interrupt') {
      // Sending a brief silence/interrupt text cue stops generation when user clicks barge-in
      liveSession.sendRealtimeInput({
        text: '[Candidate interrupted — please pause and listen.]',
      });
    } else if (msg.type === 'end') {
      cleanup();
      clientWs.close(1000, 'Session ended');
    }
  });

  clientWs.on('close', cleanup);
  clientWs.on('error', cleanup);
});

async function startServer() {
  // Guarantee all unknown /api/* routes return JSON instead of index.html
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global Express JSON error handler for unexpected middleware/body errors
  app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api')) {
      console.error('API middleware error:', err);
      res.status(500).json({ error: err.message || 'Unexpected server error.' });
      return;
    }
    next(err);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.on('error', (err) => {
    console.error('Server listen error:', err);
    process.exit(1);
  });

  const shutdown = () => {
    wss.close();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AV_AI_Mock_Interivew server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
