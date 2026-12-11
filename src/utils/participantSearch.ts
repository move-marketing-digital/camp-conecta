import type { Participant } from '../types/participant';

export function normalizeDirectoryQuery(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase().replace(/^@/, '');
}

export function normalizeSegmentName(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function matchesParticipant(participant: Participant, query: string) {
  const categories = participant.categories?.length ? participant.categories : [participant.category];
  return normalizeDirectoryQuery([
    participant.name, ...categories, participant.launchRole ?? '', participant.roleOrBusiness ?? '',
    participant.bio ?? '', ...participant.instagramHandles, ...participant.instagramUrls,
    participant.linkedinHandle ?? '', participant.linkedinUrl ?? '',
  ].join(' ')).includes(query);
}
