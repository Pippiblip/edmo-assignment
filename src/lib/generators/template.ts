import type {
  AdCopyContent,
  CampaignBrief,
  CampaignGenerator,
  Channel,
  ChannelOptionInput,
  ChannelRecommendation,
  LandingPageContent,
  RegFormContent,
} from "./interface";

const UNIVERSITY_NAME = "Connected University";
const CONTACT_EMAIL = "admissions@connected.example.edu";

// Add to ChannelSpec:
interface ChannelSpec {
  cpr: number;
  budgetShare: number;
  rationale: string;
  cta: string;
  maxHeadline: number;
  maxDescription: number;
}

// Add limits to each entry in CHANNEL_DEFAULTS:



const fit = (s: string, max: number): string =>
  s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;


const CHANNEL_DEFAULTS: Record<Channel, ChannelSpec> = {
  GOOGLE_SEARCH: {
    cpr: 45,
    budgetShare: 0.35,
    rationale: "Captures high-intent prospective students actively searching for degree programs.",
    cta: "Reserve Your Spot",
    maxHeadline: 30,
    maxDescription: 90,
  },
  LINKEDIN: {
    cpr: 65,
    budgetShare: 0.25,
    rationale: "Targets working professionals by job title, industry, and prior degree.",
    cta: "Register Now",
    maxHeadline: 70,
    maxDescription: 150,
  },
  META: {
    cpr: 30,
    budgetShare: 0.25,
    rationale: "Drives broad awareness and cost-efficient event registrations.",
    cta: "Sign Up Today",
    maxHeadline: 40,
    maxDescription: 125,
  },
  RETARGETING: {
    cpr: 18,
    budgetShare: 0.15,
    rationale: "Re-engages recent program page visitors at the lowest paid CPR.",
    cta: "Complete Registration",
    maxHeadline: 40,
    maxDescription: 125,
  },
  ORGANIC: {
    cpr: 0,
    budgetShare: 0,
    rationale: "Zero-spend reach via university social channels and faculty networks.",
    cta: "Learn More",
    maxHeadline: 60,
    maxDescription: 200,
  },
  EMAIL: {
    cpr: 0,
    budgetShare: 0,
    rationale: "Direct outreach to opted-in inquiry lists at zero media cost.",
    cta: "RSVP Now",
    maxHeadline: 60,
    maxDescription: 200,
  },
};


const formatDate = (date: Date): string =>
  date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export class TemplateGenerator implements CampaignGenerator {
  async generateRecommendations(brief: CampaignBrief): Promise<ChannelRecommendation[]> {
    return (Object.entries(CHANNEL_DEFAULTS) as [Channel, ChannelSpec][]).map(
      ([channel, spec]) => ({
        channel,
        audience: brief.audience,
        rationale: spec.rationale,
        cpr: spec.cpr,
        budget: Math.round(brief.paidBudget * spec.budgetShare),
        selected: spec.cpr === 0 || spec.budgetShare > 0,
      })
    );
  }

  async generateAdCopy(
    brief: CampaignBrief,
    channel: ChannelOptionInput
  ): Promise<AdCopyContent> {
    const { cta, maxHeadline, maxDescription } = CHANNEL_DEFAULTS[channel.channel];
    return {
      channel: channel.channel,
      headline: fit(`${brief.program} ${brief.eventType} — ${UNIVERSITY_NAME}`, maxHeadline),
      description: fit(
        `Join our ${formatDate(brief.eventDate)} session for ${channel.audience}. Explore curriculum, admissions timelines, and Q&A with faculty.`,
        maxDescription
      ),
      cta,
    };
  }

  async generateLandingPage(brief: CampaignBrief): Promise<LandingPageContent> {
    return {
      heroHeadline: brief.title,
      subheadline: `Discover the ${brief.program} at ${UNIVERSITY_NAME} on ${formatDate(brief.eventDate)}.`,
      bullets: [
        `Live overview of the ${brief.program} curriculum and flexible formats`,
        "Admissions requirements, deadlines, and financial aid resources",
        "Interactive Q&A with faculty and admissions advisors",
      ],
      ctaText: "Register for the Event",
      contactEmail: CONTACT_EMAIL,
    };
  }

   async generateRegistrationForm(brief: CampaignBrief): Promise<RegFormContent> {
    const consentText = `I agree to receive event reminders and ${brief.program} admissions updates from ${UNIVERSITY_NAME}.`;
    return {
      fields: [
        { name: "firstName", label: "First Name", type: "text", required: true },
        { name: "lastName", label: "Last Name", type: "text", required: true },
        { name: "email", label: "Email Address", type: "email", required: true },
        { name: "phone", label: "Phone Number", type: "tel", required: false },
        { name: "email_consent", label: consentText, type: "checkbox", required: true },
      ],
      emailConsent: true,
      consentText,
    };
  }

}
