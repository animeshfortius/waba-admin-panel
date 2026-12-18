export function getAgentPermittedChannels(allAccounts: any[]): any[] {
  if (!Array.isArray(allAccounts)) return [];
  if (typeof window === "undefined") return allAccounts;

  const rawAgent = localStorage.getItem("currentAgent");
  if (!rawAgent) return allAccounts; // Admin sees all channels

  try {
    const agent = JSON.parse(rawAgent);
    if (!agent || typeof agent !== "object") return [];

    let permittedList: string[] = [];
    if (Array.isArray(agent.assignedChannelsList)) {
      permittedList = agent.assignedChannelsList
        .map((v: any) => String(v).trim())
        .filter(Boolean);
    } else if (typeof agent.assignedChannels === "string") {
      try {
        const parsed = JSON.parse(agent.assignedChannels);
        if (Array.isArray(parsed)) {
          permittedList = parsed
            .map((v: any) => String(v).trim())
            .filter(Boolean);
        }
      } catch {
        permittedList = agent.assignedChannels
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean);
      }
    }

    if (permittedList.length > 0) {
      const exactPermitted = new Set(permittedList);
      const normalizedPermitted = new Set(
        permittedList
          .map((p) => p.replace(/\D/g, ""))
          .filter((d) => d.length >= 7)
      );

      return allAccounts.filter((acc) => {
        const displayPhone = String(acc?.displayPhone || "").trim();
        const phoneNumberId = String(acc?.phoneNumberId || "").trim();
        const wabaId = String(acc?.wabaId || "").trim();
        const accPhone = displayPhone.replace(/\D/g, "");

        return (
          (displayPhone && exactPermitted.has(displayPhone)) ||
          (phoneNumberId && exactPermitted.has(phoneNumberId)) ||
          (wabaId && exactPermitted.has(wabaId)) ||
          (accPhone.length >= 7 && normalizedPermitted.has(accPhone))
        );
      });
    }

    return agent.allChannelAccess ? allAccounts : [];
  } catch (err) {
    console.error("Agent channel filter error:", err);
    return [];
  }
}

export function isAgentSession(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem("currentAgent"));
}