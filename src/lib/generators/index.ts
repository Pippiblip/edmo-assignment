import type { CampaignBrief, CampaignGenerator } from "./interface";
import { LLMGenerator } from "./llm";
import { TemplateGenerator } from "./template";

export { LLMGenerator, TemplateGenerator };


export function getCampaignGenerator(): CampaignGenerator {
  const apiKey = process.env.LLM_API_KEY?.trim() || process.env.GROQ_API_KEY?.trim();

  return apiKey ? new LLMGenerator(apiKey) : new TemplateGenerator();
}

export function toBrief(campaign: {
  eventType: string;
  program: string;
  title: string;
  eventDate: Date;
  audience: string;
  regGoal: number;
  paidBudget: number;
}): CampaignBrief {
  return {
    eventType: campaign.eventType,
    program: campaign.program,
    title: campaign.title,
    eventDate: campaign.eventDate,
    audience: campaign.audience,
    regGoal: campaign.regGoal,
    paidBudget: campaign.paidBudget,
  };
}
