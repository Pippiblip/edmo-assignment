"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getRole } from "@/lib/api/client";
import { AppShell } from "@/components/layout/AppShell";
import { BriefForm } from "@/components/campaign/BriefForm";
import { ChatPanel } from "@/components/campaign/ChatPanel";

export default function NewCampaignPage() {
  const router = useRouter();
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    setBlocked(getRole() === "admissions_advisor");
  }, []);

  return (
    <AppShell
      blocked={blocked}
      onRoleChange={(r) => setBlocked(r === "admissions_advisor")}
      activeStep="brief"
      renderPanel={(panel) =>
        panel === "chat" ? (
          <ChatPanel
            onForbidden={() => setBlocked(true)}
            onExecuted={(res) => {
              const id = (res?.campaign as { id?: string } | undefined)?.id;
              if (id) router.push(`/campaigns/${id}?step=plan`);
            }}
          />
        ) : null
      }
    >
      <BriefForm
        onCreated={(c) => router.push(`/campaigns/${c.id}?step=plan`)}
        onForbidden={() => setBlocked(true)}
      />
    </AppShell>
  );
}
