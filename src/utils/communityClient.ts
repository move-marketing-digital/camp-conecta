import type { AuthProvider } from '../types/community';
import type { Participant } from '../types/participant';

export interface CommunitySession {
  authEnabled: boolean;
  authProviders: AuthProvider[];
  instagramEnabled: boolean;
  account: { id: string; name: string; email: string | null; provider: string; isAdmin: boolean } | null;
  profile?: Participant | null;
  claim?: { status: 'pending' | 'approved' | 'rejected'; reason: string | null; participant_id: string } | null;
}

export async function communityRequest<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  return data as T;
}
