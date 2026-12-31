# Cadence — AI Mock Interview Studio

A full-stack, real-time voice mock interview platform powered by the **Google Gemini Live API**, **WebSockets**, **Web Audio API**, **React**, **TypeScript**, **Tailwind CSS**, and **Firebase**.

## Features

- **Real-Time Voice Interview Mode**: Low-latency two-way conversation using `gemini-4-live` with 16kHz PCM microphone input, 24kHz gapless PCM audio playback, natural barge-in/interruption, live transcription, mute/unmute, pause/resume, dynamic voice switching, and auto-reconnection with context preservation.
- **Intelligent Interviewer Persona**: Adaptive questioning tailored to role, experience level, interview type, difficulty, and selected topics (.NET, C#, OOPs, ASP.NET Core, Web API, Middleware, EF Core, SQL Server, React.js, Azure services, KQL, Microservices, Design Patterns, Repository Pattern, and SOLID principles).
- **Resume Upload (PDF & DOCX)**: Secure server-side parsing extracting skills, experience, projects, and personalized interview questions.
- **Feedback Dashboard**: Structured post-interview evaluation with overall score gauge, Technical/Communication/Accuracy/Confidence metrics, radar & bar charts, strengths/weaknesses, expandable question-by-question model answers with explanations, and recommended learning topics.
- **Interview History**: Private cloud history stored in Firebase Firestore with score progression chart, filters, full transcript drawer, and JSON export.
- **Dark & Light Themes**: Full dual-theme support with glassmorphism panels and animated blue/purple voice orb.

## Architecture

- **Frontend (`src/`)**: React 19 + TypeScript + Tailwind CSS v4 + Recharts + Web Audio API.
- **Backend (`server.ts`, `server/`)**: Express + `ws` WebSocket server running on port 3000. All Gemini API calls and `GEMINI_API_KEY` stay strictly on the server.
- **Auth & Persistence**: Firebase Google Authentication secures both REST endpoints (`Authorization: Bearer <ID_TOKEN>`) and WebSocket sessions (first-frame auth message verified via `firebase-admin/auth`). Completed sessions and transcripts are stored in Firestore under per-user security rules (`firestore.rules`).

## Environment Variables

Configure these values (see `.env.example`):

- `GEMINI_API_KEY` — Gemini API key used server-side for `gemini-4-live` and `gemini-helium`.
- `APP_URL` — Hosted application URL.
- `PORT` — Server port (defaults to `3000`).

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in a browser that supports microphone access (`getUserMedia`).

## Security Notes

- Review and harden `firestore.rules` before sharing the application broadly.
- Never expose `GEMINI_API_KEY` in client code or `VITE_*` variables.
- Run `npm run lint` and `npx eslint firestore.rules` after making schema or rule changes.
