export function getAgentPermittedChannels(allAccounts: any[]): any[] {
  if (typeof window === "undefined") return allAccounts;

  const rawAgent = localStorage.getItem("currentAgent");
  if (!rawAgent) return allAccounts; // Admin sees all channels

  try {
    const agent = JSON.parse(rawAgent);

    let permittedList: string[] = [];
    if (Array.isArray(agent.assignedChannelsList)) {
      permittedList = agent.assignedChannelsList.map((v: any) => String(v).trim()).filter(Boolean);
    } else if (typeof agent.assignedChannels === "string") {
      try {
        const parsed = JSON.parse(agent.assignedChannels);
        if (Array.isArray(parsed)) {
          permittedList = parsed.map((v: any) => String(v).trim()).filter(Boolean);
        }
      } catch {
        permittedList = agent.assignedChannels
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean);
      }
    }

    if (permittedList.length > 0) {
      const normalizedPermitted = permittedList
        .map((p) => p.replace(/\D/g, ""))
        .filter(Boolean);

      return allAccounts.filter((acc) => {
        const accPhone = String(acc?.displayPhone || "").replace(/\D/g, "");
        const phoneNumberId = String(acc?.phoneNumberId || "").trim();
        const wabaId = String(acc?.wabaId || "").trim();
        const displayPhone = String(acc?.displayPhone || "").trim();

        return (
          (displayPhone && permittedList.includes(displayPhone)) ||
          (phoneNumberId && permittedList.includes(phoneNumberId)) ||
          (wabaId && permittedList.includes(wabaId)) ||
          (accPhone && normalizedPermitted.includes(accPhone))
        );
      });
    }

    return agent.allChannelAccess ? allAccounts : [];
  } catch (err) {
    console.error("Agent channel filter error:", err);
    return allAccounts;
  }
}

export function isAgentSession(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem("currentAgent"));
}