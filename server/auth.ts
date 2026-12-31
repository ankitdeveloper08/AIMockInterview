import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

function loadProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId || '';
  } catch {
    return process.env.FIREBASE_PROJECT_ID || '';
  }
}

const projectId = loadProjectId();

if (projectId && projectId !== 'remixed-project-id') {
  if (!getApps().length) {
    initializeApp({ projectId });
  }
}

export async function verifyFirebaseToken(token: string | undefined): Promise<DecodedIdToken | null> {
  if (!token || !projectId || projectId === 'remixed-project-id') {
    return null;
  }
  try {
    const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    return decoded;
  } catch (err) {
    console.warn('Token verification failed:', err instanceof Error ? err.message : 'unknown error');
    return null;
  }
}

export interface AuthedRequest extends Request {
  user?: DecodedIdToken;
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const decoded = await verifyFirebaseToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
    return;
  }
  req.user = decoded;
  next();
}
