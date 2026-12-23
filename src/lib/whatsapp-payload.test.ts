import assert from "node:assert/strict";
import test from "node:test";
import { extractWhatsAppTextMessages } from "./whatsapp-payload.ts";

test("delivery and read status events are acknowledged as non-message payloads", () => {
  const payload = {
    entry: [{
      changes: [{
        value: {
          statuses: [{ id: "wamid.status", status: "read" }],
        },
      }],
    }],
  };
  assert.deepEqual(extractWhatsAppTextMessages(payload), []);
});

test("only text messages are extracted and sender profile names are optional", () => {
  const payload = {
    entry: [{
      changes: [{
        value: {
          contacts: [{ wa_id: "6281234567890", profile: { name: "Pengirim" } }],
          messages: [
            { id: "wamid.text", from: "6281234567890", type: "text", text: { body: "Isi pesan" } },
            { id: "wamid.image", from: "6281234567890", type: "image", image: { id: "image-1" } },
          ],
        },
      }],
    }],
  };
  assert.deepEqual(extractWhatsAppTextMessages(payload), [{
    id: "wamid.text",
    from: "6281234567890",
    body: "Isi pesan",
    senderName: "Pengirim",
  }]);
});
