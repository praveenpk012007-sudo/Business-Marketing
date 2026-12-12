import { auth } from './firebase.ts';
import type {
  DraftFollowupRequest,
  DraftFollowupResponse,
  LeadFeaturesInput,
  ModelInfo,
  ScoreResult,
} from '../types/lead.ts';

async function getAuthHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to perform this action.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function apiPost<T>(url: string, body: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchModelInfo(): Promise<ModelInfo> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/model-info', { headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Failed to load scoring model info');
  }
  return data as ModelInfo;
}

export async function scoreLeadOnServer(features: LeadFeaturesInput): Promise<ScoreResult> {
  return apiPost<ScoreResult>('/api/score', features);
}

export async function scoreLeadsBatchOnServer(items: LeadFeaturesInput[]): Promise<ScoreResult[]> {
  const res = await apiPost<{ results: ScoreResult[] }>('/api/score/batch', { items });
  return res.results;
}

export async function draftFollowupOnServer(
  payload: DraftFollowupRequest
): Promise<DraftFollowupResponse> {
  return apiPost<DraftFollowupResponse>('/api/draft-followup', payload);
}
