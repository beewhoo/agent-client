export interface AgentClientOptions {
  baseUrl: string;
  profile?: string;
  getAuthToken?: () => Promise<string | null>;
}

export interface Session {
  sessionId: string;
  profile: string;
}

export type ChatEvent =
  | { type: "text"; content: string }
  | { type: "done" }
  | { type: "error"; content: string };

export interface AgentClient {
  createSession(): Promise<Session>;
  chat(sessionId: string, message: string): AsyncGenerator<ChatEvent>;
}
