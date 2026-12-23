type JsonRecord = Record<string, unknown>;

export type WhatsAppTextMessage = {
  id: string;
  from: string;
  body: string;
  senderName: string | null;
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function extractWhatsAppTextMessages(payload: unknown): WhatsAppTextMessage[] {
  if (!isRecord(payload) || !Array.isArray(payload.entry)) return [];
  const messages: WhatsAppTextMessage[] = [];

  for (const entry of payload.entry) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (!isRecord(change) || !isRecord(change.value)) continue;
      const value = change.value;
      if (!Array.isArray(value.messages)) continue;
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];

      for (const item of value.messages) {
        if (!isRecord(item) || item.type !== "text" || !isRecord(item.text)) continue;
        if (
          typeof item.id !== "string"
          || item.id.length < 1
          || item.id.length > 200
          || typeof item.from !== "string"
          || typeof item.text.body !== "string"
        ) continue;

        const contact = contacts.find(
          (candidate) => isRecord(candidate) && candidate.wa_id === item.from,
        );
        const profile = isRecord(contact) && isRecord(contact.profile) ? contact.profile : null;
        messages.push({
          id: item.id,
          from: item.from.slice(0, 40),
          body: item.text.body.slice(0, 10_000),
          senderName: profile && typeof profile.name === "string" ? profile.name.slice(0, 200) : null,
        });
      }
    }
  }

  return messages;
}
