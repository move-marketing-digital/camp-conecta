import type { Participant, ProfileForm } from '../types/participant';

export function profileFormValues(profile?: Participant | null, initialName = ''): ProfileForm {
  return {
    name: profile?.name ?? initialName,
    city: profile?.city ?? '',
    category: profile?.category ?? 'Outros',
    launchRole: profile?.launchRole ?? null,
    roleOrBusiness: profile?.roleOrBusiness ?? '',
    bio: profile?.bio ?? '',
    instagramInput: profile?.instagramHandles.map((handle) => `@${handle}`).join(' ') ?? '',
    linkedinInput: profile?.linkedinUrl ?? '',
  };
}
