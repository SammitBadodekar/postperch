export type Inbox = { id: string; address: string };
export type Message = {
  id: string;
  inbox_id: string;
  direction: "sent" | "received";
  sender: string;
  recipient: string;
  subject: string;
  created: string;
  size: number;
};
export type Event = {
  id: string;
  kind: string;
  message_id: string;
  inbox_id: string;
  created: string;
};
export class PostPerch {
  constructor(
    private readonly key: string,
    private readonly base = "https://postperch.xyz",
  ) {}
  async request<T>(
    path: string,
    body?: object,
    signal?: AbortSignal,
  ): Promise<T> {
    const r = await fetch(this.base + "/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + this.key,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal,
    });
    if (!r.ok) throw Error(r.status + " " + (await r.text()).slice(0, 200));
    return (
      path.startsWith("attachments/") ? await r.arrayBuffer() : await r.json()
    ) as T;
  }
  inboxes() {
    return this.request<Inbox[]>("inboxes");
  }
  create(name: string, domain?: string) {
    return this.request<Inbox>("inboxes", { name, domain });
  }
  messages(inbox_id = "", offset = 0) {
    return this.request<Message[]>(
      "messages?offset=" +
        offset +
        (inbox_id ? "&inbox_id=" + encodeURIComponent(inbox_id) : ""),
    );
  }
  read(id: string) {
    return this.request<
      Message & {
        body: string;
        attachments: { id: string; filename: string; size: number }[];
      }
    >("messages/" + encodeURIComponent(id));
  }
  download(id: string) {
    return this.request<ArrayBuffer>("attachments/" + encodeURIComponent(id));
  }
  send(inbox_id: string, to: string, subject: string, body: string) {
    return this.request<{ id: string }>("send", {
      inbox_id,
      to,
      subject,
      body,
    });
  }
  reply(id: string, body: string) {
    return this.request<{ id: string }>(
      "messages/" + encodeURIComponent(id) + "/reply",
      { body },
    );
  }
  wait(after = "0", seconds = 120, signal?: AbortSignal) {
    return this.request<Event[]>(
      "wait?after=" + encodeURIComponent(after) + "&seconds=" + seconds,
      undefined,
      signal,
    );
  }
  async *listen(after = "0", signal?: AbortSignal): AsyncGenerator<Event> {
    while (!signal?.aborted)
      for (const event of await this.wait(after, 120, signal)) {
        yield event;
        after = event.id;
      }
  }
}
