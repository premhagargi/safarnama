/**
 * Meta WhatsApp Cloud API over fetch (no SDK). Sends one template message.
 */
import { whatsappCredentials } from "./config";

export type SendResult =
  | { ok: true; id: string }
  | { ok: false; retryable: boolean; code: string; reason: string };

export type TemplateMessage = {
  to: string; // E.164
  template: string;
  language: string;
  params: string[];
};

const TIMEOUT_MS = 8000;

/** Plain-language reasons for the errors staff are most likely to meet. */
export function explainMetaError(code: number | string | undefined, template: string, message?: string): { reason: string; retryable: boolean } {
  switch (Number(code)) {
    case 131030:
      return { reason: "Meta's test setup only delivers to numbers added as recipients in the Meta dashboard.", retryable: false };
    case 132000:
      return { reason: `The number of details doesn't match the "${template}" template in Meta.`, retryable: false };
    case 132001:
      return { reason: `The "${template}" template doesn't exist in Meta yet, or isn't approved.`, retryable: false };
    case 132015:
    case 132016:
      return { reason: `The "${template}" template is paused or disabled in Meta.`, retryable: false };
    case 131026:
      return { reason: "This number can't receive WhatsApp messages.", retryable: false };
    case 131050:
      return { reason: "The guest has turned off messages from this business in WhatsApp.", retryable: false };
    case 190:
      return { reason: "Meta refused the WhatsApp access token. It may have expired.", retryable: false };
    case 10:
    case 200:
      return { reason: "The access token doesn't have permission to send from this WhatsApp number.", retryable: false };
    case 4:
    case 80007:
    case 130429:
    case 131056:
      return { reason: "Meta is limiting how fast we send. Try again in a minute.", retryable: true };
    case 131000:
    case 1:
    case 2:
      return { reason: "WhatsApp had a temporary problem. Try again in a minute.", retryable: true };
    default:
      return { reason: message ? `Meta refused the message: ${message.slice(0, 160)}` : "Meta refused the message.", retryable: false };
  }
}

export async function sendTemplate(msg: TemplateMessage): Promise<SendResult> {
  const creds = whatsappCredentials();
  if (!creds) return { ok: false, retryable: false, code: "not_configured", reason: "WhatsApp isn't connected yet." };

  const body = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: msg.to.replace(/\D/g, ""),
    type: "template",
    template: {
      name: msg.template,
      language: { code: msg.language },
      ...(msg.params.length
        ? { components: [{ type: "body", parameters: msg.params.map((text) => ({ type: "text", text })) }] }
        : {}),
    },
  };

  let res: Response;
  try {
    res = await fetch(`https://graph.facebook.com/${creds.version}/${encodeURIComponent(creds.phoneNumberId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${creds.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    return { ok: false, retryable: true, code: "network", reason: "Couldn't reach WhatsApp. Try again in a minute." };
  }

  const json = (await res.json().catch(() => null)) as
    | { messages?: { id?: string }[]; error?: { code?: number; message?: string; error_data?: { details?: string } } }
    | null;

  const id = json?.messages?.[0]?.id;
  if (res.ok && id) return { ok: true, id };

  const e = json?.error;
  const { reason, retryable } = explainMetaError(e?.code, msg.template, e?.error_data?.details || e?.message);
  return { ok: false, retryable: retryable || res.status >= 500, code: String(e?.code ?? res.status), reason };
}
