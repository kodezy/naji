export type SseEvent = { event: string; data: string };

export type SseStream = {
  status: number;
  events: SseEvent[];
  closed: Promise<void>;
  close: () => void;
};

export async function openStream(url: string, cookie: string): Promise<SseStream> {
  const controller = new AbortController();
  const response = await fetch(url, {
    headers: { Cookie: cookie, Accept: "text/event-stream" },
    signal: controller.signal,
  });
  const events: SseEvent[] = [];
  const closed = read(response, events);

  return { status: response.status, events, closed, close: () => controller.abort() };
}

export function messages(stream: SseStream): SseEvent[] {
  return stream.events.filter(({ event }) => event === "message");
}

export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function read(response: Response, events: SseEvent[]): Promise<void> {
  if (!response.body) {
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        return;
      }

      buffer += decoder.decode(value, { stream: true });

      for (let end = buffer.indexOf("\n\n"); end !== -1; end = buffer.indexOf("\n\n")) {
        events.push(parse(buffer.slice(0, end)));
        buffer = buffer.slice(end + 2);
      }
    }
  } catch {
    return;
  }
}

function parse(block: string): SseEvent {
  const lines = block.split("\n");
  const field = (name: string) =>
    lines
      .find((line) => line.startsWith(`${name}:`))
      ?.slice(name.length + 1)
      .trim() ?? "";

  return { event: field("event") || "message", data: field("data") };
}
