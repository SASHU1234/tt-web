/**
 * Privacy-conscious analytics events. No provider is installed: events are pushed to
 * `window.dataLayer` (for a tag manager the brand may add later) and dispatched as a
 * `site-analytics` DOM event. Only whitelisted, non-personal properties are ever sent —
 * never names, contact details or enquiry text.
 *
 * click_whatsapp / click_gmail mean "the contact link was clicked", NOT "a lead was received":
 * the message is only sent if the customer presses Send in WhatsApp or their email app.
 */
import type { ProductId } from "../config/site.ts";

export type AnalyticsEvent =
  | "view_product"
  | "select_product"
  | "open_quote"
  | "select_quantity"
  | "click_whatsapp"
  | "click_gmail"
  | "click_bulk_enquiry"
  | "complete_nfc_demo";

export type AnalyticsProps = {
  product?: ProductId | "both" | "";
  source?: string;
  quantity_bucket?: string;
  channel?: "whatsapp" | "gmail" | "mailto" | "copy";
};

const ALLOWED: (keyof AnalyticsProps)[] = ["product", "source", "quantity_bucket", "channel"];

export function quantityBucket(n: number | null): string {
  if (n === null) return "unknown";
  return n < 5 ? "1-4" : n < 25 ? "5-24" : n < 100 ? "25-99" : "100+";
}

export function track(event: AnalyticsEvent, props: AnalyticsProps = {}) {
  if (typeof window === "undefined") return;
  const payload: Record<string, string> = { event };
  for (const k of ALLOWED) if (props[k]) payload[k] = String(props[k]).slice(0, 40);
  const w = window as unknown as { dataLayer?: unknown[] };
  (w.dataLayer ??= []).push(payload);
  window.dispatchEvent(new CustomEvent("site-analytics", { detail: payload }));
  if (process.env.NODE_ENV === "development") console.debug("[analytics]", payload);
}
