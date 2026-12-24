import { type AiClassificationResult, type IncomingMessageInput, type SavedMessage } from "@/lib/types";
import { isRecord } from "@/lib/validation";

const STORAGE_KEY = "smart-inbox-classifier-messages";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

let idCounter = 0;

function createId(): string {
  if (isBrowser() && "crypto" in window && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  idCounter += 1;
  return `${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

function isSavedMessage(value: unknown): value is SavedMessage {
  if (!isRecord(value)) return false;

  // Messages from channels such as WhatsApp have no email address, so an empty one is allowed.
  if (typeof value.senderEmail !== "string") return false;

  const requiredStringFields = ["id", "createdAt", "senderName", "subject", "body", "source"] as const;
  for (const field of requiredStringFields) {
    const fieldValue = value[field];
    if (typeof fieldValue !== "string" || fieldValue.trim() === "") return false;
  }

  const analysis = value.analysis;
  if (!isRecord(analysis)) return false;

  if (typeof analysis.category !== "string" || analysis.category.trim() === "") return false;

  return true;
}

const listeners = new Set<() => void>();

export function subscribeToSavedMessages(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function writeSavedMessages(messages: SavedMessage[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  listeners.forEach((listener) => listener());
}

export function getSavedMessagesSnapshot(): string {
  if (!isBrowser()) return "";

  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function parseSavedMessages(raw: string): SavedMessage[] {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as SavedMessage[];
    return Array.isArray(parsed)
      ? parsed.filter(isSavedMessage).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [];
  } catch {
    return [];
  }
}

function getSavedMessages(): SavedMessage[] {
  return parseSavedMessages(getSavedMessagesSnapshot());
}

/** Throws when the browser refuses the write, for example because storage is full or blocked. */
export function saveMessage(input: IncomingMessageInput, analysis: AiClassificationResult): SavedMessage {
  const savedMessage: SavedMessage = {
    ...input,
    id: createId(),
    createdAt: new Date().toISOString(),
    analysis,
  };

  const messages = getSavedMessages();
  writeSavedMessages([savedMessage, ...messages]);
  return savedMessage;
}

export function deleteSavedMessage(id: string): void {
  if (!isBrowser()) return;
  const nextMessages = getSavedMessages().filter((message) => message.id !== id);
  writeSavedMessages(nextMessages);
}
