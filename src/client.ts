import type { AgentClient, AgentClientOptions, ChatEvent, Session } from "./types";

export function createAgentClient(options: AgentClientOptions): AgentClient {
  const { baseUrl, profile = "marketing", getAuthToken } = options;

  async function headers(): Promise<Record<string, string>> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (getAuthToken) {
      const token = await getAuthToken();
      if (token) h["Authorization"] = `Bearer ${token}`;
    }
    return h;
  }

  return {
    async createSession(): Promise<Session> {
      const res = await fetch(`${baseUrl}/api/agent/session`, {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify({ profile }),
      });

      if (!res.ok) {
        throw new Error(`Failed to create session: ${res.status}`);
      }

      return res.json() as Promise<Session>;
    },

    async *chat(sessionId: string, message: string): AsyncGenerator<ChatEvent> {
      const res = await fetch(`${baseUrl}/api/agent/chat`, {
        method: "POST",
        headers: {
          ...(await headers()),
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({ message, profile }),
      });

      if (!res.ok) {
        throw new Error(`Chat request failed: ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6)) as ChatEvent;
            yield event;
            if (event.type === "done" || event.type === "error") return;
          } catch {
            // skip malformed lines
          }
        }
      }
    },
  };
}
