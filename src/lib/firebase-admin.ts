import fs from 'node:fs';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function loadFirebaseProjectId(): string | undefined {
  try {
    const configUrl = new URL('../../firebase-applet-config.json', import.meta.url);
    const raw = fs.readFileSync(configUrl, 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
      return parsed.projectId.trim();
    }
  } catch {
    // Fallback to runtime GCP project environment variables
  }
  return process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || undefined;
}

const projectId = loadFirebaseProjectId();

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(projectId ? { projectId } : undefined);

export const adminAuth = getAuth(adminApp);
