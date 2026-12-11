export const PARTICIPANT_CATEGORIES = [
  'IA & Automação',
  'Desenvolvimento Web',
  'Negócios',
  'Vendas & Comercial',
  'Estratégia & Lançamentos',
  'Marketing & Tráfego',
  'Saúde & Bem-Estar',
  'Educação & Mentoria',
  'Comunicação & Branding',
  'Outros',
] as const;

export const PARTICIPANT_CATEGORY_MAX_LENGTH = 60;
export type ParticipantCategory = string;

export const LAUNCH_ROLES = ['Especialista', 'Estrategista'] as const;
export type LaunchRole = (typeof LAUNCH_ROLES)[number];

export interface Participant {
  id: string;
  name: string;
  city: string | null;
  roleOrBusiness: string | null;
  bio: string | null;
  category: ParticipantCategory;
  categories?: ParticipantCategory[];
  launchRole?: LaunchRole | null;
  instagramHandles: string[];
  instagramUrls: string[];
  linkedinUrl: string | null;
  linkedinHandle: string | null;
  websiteUrl?: string | null;
  isFeaturedOrganizer?: boolean;
  isClaimable?: boolean;
  hasSocialLinks: boolean;
  joinedAt: string | null;
  source: 'whatsapp' | 'featured' | 'manual' | 'imported';
}

export interface ParsedChatResult {
  eventTitle: string;
  participants: Participant[];
  stats: {
    totalMessages: number;
    participantsWithLinks: number;
    participantsIntroOnly: number;
    totalInstagramLinks: number;
    totalLinkedinLinks: number;
  };
}

export interface ProfileForm {
  name: string;
  city: string;
  category: ParticipantCategory;
  launchRole: LaunchRole | null;
  roleOrBusiness: string;
  bio: string;
  instagramInput: string;
  linkedinInput: string;
}
