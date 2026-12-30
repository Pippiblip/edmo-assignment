export type Channel =
  | "META"
  | "LINKEDIN"
  | "GOOGLE_SEARCH"
  | "RETARGETING"
  | "ORGANIC"
  | "EMAIL";

export interface CampaignBrief {
  eventType: string;
  program: string;
  title: string;
  eventDate: Date;
  audience: string;
  regGoal: number;
  paidBudget: number;
}

export interface ChannelRecommendation {
  channel: Channel;
  audience: string;
  rationale: string;
  cpr: number;
  budget: number;
  selected: boolean;
}

export interface ChannelOptionInput {
  channel: Channel;
  audience: string;
}

export interface AdCopyContent {
  channel: Channel;
  headline: string;
  description: string;
  cta: string;
}

export interface LandingPageContent {
  heroHeadline: string;
  subheadline: string;
  bullets: string[];
  ctaText: string;
  contactEmail: string;
}

export interface RegFormField {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "select" | "checkbox";
  required: boolean;
}


export interface RegFormContent {
  fields: RegFormField[];
  emailConsent: boolean;
  consentText: string;
}

export interface CampaignGenerator {
  generateRecommendations(brief: CampaignBrief): Promise<ChannelRecommendation[]>;
  generateAdCopy(brief: CampaignBrief, channel: ChannelOptionInput): Promise<AdCopyContent>;
  generateLandingPage(brief: CampaignBrief): Promise<LandingPageContent>;
  generateRegistrationForm(brief: CampaignBrief): Promise<RegFormContent>;
}
