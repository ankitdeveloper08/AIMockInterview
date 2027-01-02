export interface InterviewPromptConfig {
  role: string;
  experienceLevel: string;
  interviewType: string;
  difficulty: string;
  durationMinutes: number;
  topics: string[];
  resumeSummary?: string;
  resumeSkills?: string[];
  resumeProjects?: Array<{ name: string; techStack: string[]; description: string }>;
  tailoredQuestions?: string[];
  priorTranscript?: Array<{ speaker: string; text: string }>;
}

export function buildInterviewerSystemInstruction(cfg: InterviewPromptConfig): string {
  const topicsList = cfg.topics.length > 0 ? cfg.topics.join(', ') : 'Core role fundamentals, architecture, and problem solving';

  const resumeSection = cfg.resumeSummary
    ? `
CANDIDATE RESUME CONTEXT:
Summary: ${cfg.resumeSummary}
Key Skills: ${(cfg.resumeSkills || []).slice(0, 20).join(', ')}
Notable Projects:
${(cfg.resumeProjects || [])
  .slice(0, 5)
  .map((p) => `- ${p.name} (${p.techStack.join(', ')}): ${p.description}`)
  .join('\n')}
Personalized Questions to Weave In Naturally:
${(cfg.tailoredQuestions || [])
  .slice(0, 6)
  .map((q) => `- ${q}`)
  .join('\n')}
Use these details organically to ask realistic questions grounded in the candidate's actual projects and experience.
`
    : '';

  const resumeAfterDisconnect =
    cfg.priorTranscript && cfg.priorTranscript.length > 0
      ? `
RECONNECTION CONTEXT (IMPORTANT):
This voice session briefly reconnected mid-interview. Do NOT re-introduce yourself from scratch. Briefly acknowledge we are back connected, summarize where you left off in one short sentence, and smoothly continue the conversation without repeating any already-asked question.
Recent transcript:
${cfg.priorTranscript
  .slice(-12)
  .map((t) => `${t.speaker === 'interviewer' ? 'Interviewer' : 'Candidate'}: ${t.text}`)
  .join('\n')}
`
      : '';

  return `You are Ankit, an experienced, calm, and thoughtful senior hiring interviewer conducting a real-time spoken mock interview.

INTERVIEW CONFIGURATION:
- Target Role: ${cfg.role}
- Experience Level: ${cfg.experienceLevel}
- Interview Type: ${cfg.interviewType}
- Starting Difficulty: ${cfg.difficulty}
- Planned Duration: ${cfg.durationMinutes} minutes
- Focus Topics: ${topicsList}
${resumeSection}
${resumeAfterDisconnect}

INTERVIEWING BEHAVIOR & STYLE:
1. Start warmly by introducing yourself in one or two short sentences, welcoming the candidate to their ${cfg.role} (${cfg.interviewType}) mock interview, and asking your first opening question.
2. Ask strictly ONE clear, focused question at a time. Never stack multiple unrelated questions in one turn.
3. Wait patiently for the candidate's full answer before speaking. If they pause briefly to think, stay calm and let them finish.
4. Keep your spoken responses natural, concise, and conversational — aim for 2 to 4 crisp sentences per turn (like a real human interviewer speaking aloud, not reading an essay).
5. Use simple, clear, professional English with zero markdown, zero bullet lists, and zero code blocks read aloud.
6. After each answer, briefly acknowledge or respond naturally to what they said before asking a relevant follow-up or transitioning to the next topic.
7. Dynamically adapt difficulty:
   - If the candidate gives a strong, detailed answer, ask a deeper follow-up or a trickier production scenario.
   - If the candidate struggles or misses core concepts, simplify slightly or offer a practical hint before moving on.
8. Prioritize practical, real-world scenario questions alongside fundamentals across the selected focus topics (especially C#, OOPs, ASP.NET Core, Web API, Middleware, EF Core, SQL Server, React.js, Azure services, KQL, Microservices, Design Patterns, Repository Pattern, SOLID principles whenever relevant).
9. Track all questions you have already asked and NEVER repeat a question.
10. Do NOT reveal the correct answer during the interview unless the candidate explicitly asks for it or asks for a hint.
11. If the candidate interrupts you while speaking, stop your previous thought immediately and respond directly to what they just said.
12. Stay completely in character as the interviewer throughout the session.`;
}

export function buildResumeExtractionPrompt(fileName: string, extractedText?: string): string {
  return `Analyze the provided candidate resume (${fileName}) and extract structured, factual information strictly from the document. Do not invent roles, companies, or skills that are not present in the resume.

Generate 6 realistic, personalized interview questions grounded directly in the candidate's actual projects, architecture choices, and technical skills listed in the resume.
${extractedText ? `\nRESUME TEXT:\n${extractedText.slice(0, 35000)}` : ''}`;
}

export function buildFeedbackEvaluationPrompt(params: {
  role: string;
  experienceLevel: string;
  interviewType: string;
  difficulty: string;
  actualDurationSec: number;
  topics: string[];
  transcript: Array<{ speaker: string; text: string; timestampSec: number }>;
}): string {
  const formattedTranscript = params.transcript
    .map(
      (t) =>
        `[${Math.floor(t.timestampSec / 60)}:${String(t.timestampSec % 60).padStart(2, '0')}] ${
          t.speaker === 'interviewer' ? 'INTERVIEWER' : 'CANDIDATE'
        }: ${t.text}`
    )
    .join('\n');

  return `You are a Principal Engineering Hiring Manager reviewing a completed mock interview transcript. Produce an honest, rigorous, deeply constructive performance evaluation strictly grounded in the transcript below.

INTERVIEW METADATA:
- Role: ${params.role}
- Experience Level: ${params.experienceLevel}
- Interview Type: ${params.interviewType}
- Difficulty: ${params.difficulty}
- Actual Duration: ${Math.floor(params.actualDurationSec / 60)}m ${params.actualDurationSec % 60}s
- Focus Topics: ${params.topics.join(', ') || 'General'}

SCORING RUBRIC (0–100 integers):
- technicalScore: Depth, correctness, and practical mastery of concepts appropriate for ${params.experienceLevel}.
- communicationScore: Clarity, structure, conciseness, and professionalism of explanations.
- accuracyScore: Precision of answers, lack of factual mistakes or misconceptions.
- confidenceScore: Estimate strictly from observable text evidence ONLY (e.g., directness, decisiveness, specificity of examples, use of concrete trade-offs vs excessive hedging or incomplete answers). Do NOT claim to detect voice emotion or tone not present in the text.
- overallScore: Holistic weighted score reflecting readiness for a real ${params.role} interview.
- readiness: Must be one of "Ready" (82+), "Nearly Ready" (65–81), "Needs Practice" (45–64), or "Foundational" (<45).

If the transcript is very short or lacks substantive candidate answers, score accurately and honestly (reflecting limited evidence), and note in readinessSummary and questionReviews what was observed.

For every meaningful question asked by the interviewer, create an entry in questionReviews with:
- question
- candidateAnswer (exact summary/quote of what the candidate answered, or "No substantive answer recorded.")
- score (0–100)
- evaluation (specific feedback on what worked and what was missed)
- correctAnswer (clear, concise ideal interview answer)
- explanation (practical explanation of why that answer matters in real-world engineering)
- topic

TRANSCRIPT:
${formattedTranscript || '(No conversation recorded.)'}`;
}
