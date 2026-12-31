import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  MAX_RESUME_SUMMARY_LEN,
  MAX_ROLE_LEN,
  MAX_TOPICS,
  MAX_TRANSCRIPT_ENTRIES,
  MAX_TRANSCRIPT_TEXT_LEN,
} from './constants';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  FeedbackReport,
  InterviewConfig,
  SavedInterviewRecord,
  TranscriptEntry,
  UserProfile,
} from '../types/interview';

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function sanitizeString(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function generateId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${raw}`.slice(0, 64);
}

export async function ensureUserProfile(preferredVoice = 'Zephyr', theme: 'dark' | 'light' = 'dark'): Promise<UserProfile | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ownerId: data.ownerId,
        displayName: data.displayName,
        email: data.email,
        preferredVoice: data.preferredVoice || preferredVoice,
        theme: data.theme === 'light' ? 'light' : 'dark',
      };
    }

    const profile = {
      ownerId: user.uid,
      displayName: sanitizeString(user.displayName || user.email?.split('@')[0] || 'Candidate', 120),
      email: sanitizeString(user.email || '', 200),
      preferredVoice: sanitizeString(preferredVoice, 80) || 'Zephyr',
      theme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profile);
    return {
      ownerId: user.uid,
      displayName: profile.displayName,
      email: profile.email,
      preferredVoice: profile.preferredVoice,
      theme: profile.theme,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(updates: {
  preferredVoice?: string;
  theme?: 'dark' | 'light';
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.preferredVoice) {
      payload.preferredVoice = sanitizeString(updates.preferredVoice, 80);
    }
    if (updates.theme) {
      payload.theme = updates.theme;
    }
    await updateDoc(ref, payload);
  } catch (error) {
    // Non-fatal if profile wasn't created yet
    console.warn('Could not persist user preference:', error);
  }
}

export async function saveInterviewSession(params: {
  config: InterviewConfig;
  actualDurationSec: number;
  questionCount: number;
  transcript: TranscriptEntry[];
  feedback: FeedbackReport;
}): Promise<SavedInterviewRecord | null> {
  const user = auth.currentUser;
  if (!user) return null;

  const interviewId = generateId('int');
  const path = `interviews/${interviewId}`;
  const effectiveRole =
    params.config.role === 'Custom role'
      ? sanitizeString(params.config.customRole || 'Software Engineer', MAX_ROLE_LEN)
      : sanitizeString(params.config.role, MAX_ROLE_LEN);

  const sanitizedTranscript: TranscriptEntry[] = params.transcript
    .slice(-MAX_TRANSCRIPT_ENTRIES)
    .map((entry, idx) => ({
      id: sanitizeString(entry.id || `t_${idx}`, 64),
      speaker: (entry.speaker === 'interviewer' ? 'interviewer' : 'candidate') as 'interviewer' | 'candidate',
      text: sanitizeString(entry.text, MAX_TRANSCRIPT_TEXT_LEN),
      timestampSec: Math.max(0, Math.round(entry.timestampSec || 0)),
    }))
    .filter((entry) => entry.text.length > 0);

  const sanitizedTopics = params.config.topics
    .slice(0, MAX_TOPICS)
    .map((t) => sanitizeString(t, 100))
    .filter((t) => t.length > 0);

  const sanitizedFeedback: FeedbackReport = {
    overallScore: clampScore(params.feedback.overallScore),
    technicalScore: clampScore(params.feedback.technicalScore),
    communicationScore: clampScore(params.feedback.communicationScore),
    accuracyScore: clampScore(params.feedback.accuracyScore),
    confidenceScore: clampScore(params.feedback.confidenceScore),
    confidenceEvidence: sanitizeString(params.feedback.confidenceEvidence, 1000),
    readiness: params.feedback.readiness,
    readinessSummary: sanitizeString(params.feedback.readinessSummary, 1000),
    strengths: (params.feedback.strengths || []).slice(0, 15).map((s) => sanitizeString(s, 300)),
    weaknesses: (params.feedback.weaknesses || []).slice(0, 15).map((s) => sanitizeString(s, 300)),
    questionReviews: (params.feedback.questionReviews || []).slice(0, 40).map((q) => ({
      question: sanitizeString(q.question, 600),
      candidateAnswer: sanitizeString(q.candidateAnswer, 2000),
      score: clampScore(q.score),
      evaluation: sanitizeString(q.evaluation, 600),
      correctAnswer: sanitizeString(q.correctAnswer, 1500),
      explanation: sanitizeString(q.explanation, 1000),
      topic: sanitizeString(q.topic || 'General', 100),
    })),
    improvementAreas: (params.feedback.improvementAreas || []).slice(0, 15).map((s) => sanitizeString(s, 300)),
    recommendedTopics: (params.feedback.recommendedTopics || []).slice(0, 20).map((t) => ({
      topic: sanitizeString(t.topic, 120),
      reason: sanitizeString(t.reason, 400),
      priority: t.priority === 'High' || t.priority === 'Low' ? t.priority : 'Medium',
    })),
  };

  const payload = {
    ownerId: user.uid,
    role: effectiveRole,
    experienceLevel: params.config.experienceLevel,
    interviewType: params.config.interviewType,
    difficulty: params.config.difficulty,
    plannedDurationMin: params.config.durationMinutes,
    actualDurationSec: Math.max(0, Math.min(7200, Math.round(params.actualDurationSec))),
    voiceName: sanitizeString(params.config.voiceName, 80) || 'Zephyr',
    questionCount: Math.max(0, Math.min(100, Math.round(params.questionCount))),
    topics: sanitizedTopics,
    resumeSummary: sanitizeString(params.config.resume?.summary || '', MAX_RESUME_SUMMARY_LEN),
    overallScore: sanitizedFeedback.overallScore,
    technicalScore: sanitizedFeedback.technicalScore,
    communicationScore: sanitizedFeedback.communicationScore,
    accuracyScore: sanitizedFeedback.accuracyScore,
    confidenceScore: sanitizedFeedback.confidenceScore,
    readiness: sanitizedFeedback.readiness,
    status: 'completed' as const,
    feedback: sanitizedFeedback,
    transcript: sanitizedTranscript,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'interviews', interviewId), payload);
    return {
      ...payload,
      id: interviewId,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserInterviews(uid: string): Promise<SavedInterviewRecord[]> {
  const path = 'interviews';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const records: SavedInterviewRecord[] = snap.docs.map((d) => {
      const data = d.data();
      const createdAt = data.createdAt;
      const createdAtMs =
        createdAt instanceof Timestamp
          ? createdAt.toMillis()
          : typeof createdAt === 'number'
            ? createdAt
            : Date.now();
      return {
        id: d.id,
        ownerId: data.ownerId,
        role: data.role,
        experienceLevel: data.experienceLevel,
        interviewType: data.interviewType,
        difficulty: data.difficulty,
        plannedDurationMin: data.plannedDurationMin,
        actualDurationSec: data.actualDurationSec,
        voiceName: data.voiceName,
        questionCount: data.questionCount,
        topics: Array.isArray(data.topics) ? data.topics : [],
        resumeSummary: data.resumeSummary || '',
        overallScore: data.overallScore ?? 0,
        technicalScore: data.technicalScore ?? 0,
        communicationScore: data.communicationScore ?? 0,
        accuracyScore: data.accuracyScore ?? 0,
        confidenceScore: data.confidenceScore ?? 0,
        readiness: data.readiness || 'Needs Practice',
        status: 'completed',
        feedback: data.feedback as FeedbackReport,
        transcript: Array.isArray(data.transcript) ? (data.transcript as TranscriptEntry[]) : [],
        createdAtMs,
      };
    });
    return records.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteInterviewRecord(interviewId: string): Promise<void> {
  const path = `interviews/${interviewId}`;
  try {
    await deleteDoc(doc(db, 'interviews', interviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
