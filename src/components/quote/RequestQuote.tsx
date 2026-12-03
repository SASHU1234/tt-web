"use client";

import { useId, useRef, useState } from "react";
import { Copy, Mail, MessageCircle } from "lucide-react";
import { products, site } from "@/config/site";
import {
  LIMITS,
  MAX_LINK_LENGTH,
  buildEnquiry,
  contactChannels,
  emptyQuote,
  enquirySubject,
  gmailComposeUrl,
  mailtoUrl,
  parseQuantity,
  validateQuote,
  whatsappUrl,
  type QuoteErrors,
  type QuoteField,
  type QuoteInput,
  type QuoteProduct,
} from "@/lib/quote";
import { quantityBucket, track } from "@/lib/analytics";

type Status =
  | { kind: "opened"; channel: "whatsapp" | "gmail" | "mailto" }
  | { kind: "copied"; what: string }
  | { kind: "copy-failed" }
  | { kind: "too-long" }
  | null;

const PRODUCT_OPTIONS: { value: QuoteProduct; label: string }[] = [
  ...products.map((p) => ({ value: p.id, label: p.name })),
  { value: "both", label: "Both" },
];

/**
 * Quotation request. Builds a structured message and hands it to WhatsApp or Gmail;
 * nothing is sent or stored by this site. Reusable: inline on the page and inside QuoteDialog.
 */
export function RequestQuote({
  initialProduct = "",
  initialQuantity = "",
  source,
}: {
  initialProduct?: QuoteProduct | "";
  initialQuantity?: string;
  source: string;
}) {
  const id = useId();
  const presets = site.quote.quantities.map(String);
  const [q, setQ] = useState<QuoteInput>(() =>
    emptyQuote(initialProduct, initialQuantity === "custom" ? "" : initialQuantity),
  );
  const [custom, setCustom] = useState(initialQuantity === "custom" || (!!initialQuantity && !presets.includes(initialQuantity)));
  const [errors, setErrors] = useState<QuoteErrors>({});
  const [status, setStatus] = useState<Status>(null);
  const root = useRef<HTMLDivElement>(null);
  const channels = contactChannels();
  const brandingOffered = site.customization.offered === true;

  const message = buildEnquiry(q, brandingOffered);
  const subject = enquirySubject(q);
  // Recipient and number come only from configuration; user text is percent-encoded into parameters.
  const links = {
    whatsapp: channels.whatsapp ? whatsappUrl(channels.whatsapp, message) : null,
    gmail: channels.email ? gmailComposeUrl(channels.email, subject, message) : null,
    mailto: channels.email ? mailtoUrl(channels.email, subject, message) : null,
  };
  const tooLong = Object.values(links).some((l) => l !== null && l.length > MAX_LINK_LENGTH);
  const lastOpen = useRef(0);

  const set = <K extends QuoteField>(k: K, v: QuoteInput[K]) => {
    setQ((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
    setStatus(null);
  };

  /** Validates before a contact link opens; blocks the link and focuses the first problem. */
  const onContact = (e: React.MouseEvent, channel: "whatsapp" | "gmail" | "mailto") => {
    const errs = validateQuote(q);
    if (Object.keys(errs).length) {
      e.preventDefault();
      setErrors(errs);
      root.current?.querySelector<HTMLElement>(`[data-field="${Object.keys(errs)[0]}"]`)?.focus();
      return;
    }
    if (tooLong) {
      e.preventDefault();
      setStatus({ kind: "too-long" });
      return;
    }
    // A fast double-click would open two WhatsApp/Gmail tabs.
    if (Date.now() - lastOpen.current < 1500) {
      e.preventDefault();
      return;
    }
    lastOpen.current = Date.now();
    if (channel === "whatsapp") track("click_whatsapp", { product: q.product, source, channel });
    else track("click_gmail", { product: q.product, source, channel });
    setStatus({ kind: "opened", channel });
  };

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ kind: "copied", what });
      track("click_gmail", { product: q.product, source, channel: "copy" });
    } catch {
      setStatus({ kind: "copy-failed" });
    }
  };

  const fid = (k: QuoteField) => `${id}-${k}`;
  const err = (k: QuoteField) =>
    errors[k] ? (
      <p id={`${fid(k)}-error`} className="mt-1.5 text-sm text-danger">
        {errors[k]}
      </p>
    ) : null;
  const described = (k: QuoteField) => (errors[k] ? `${fid(k)}-error` : undefined);
  const chip =
    "cursor-pointer rounded-md border border-ink-line px-3.5 py-2 text-sm tabular-nums transition-colors duration-150 hover:border-ink/40 has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-accent";

  return (
    <div ref={root} className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <div className="space-y-7">
        <fieldset aria-describedby={described("product")}>
          <legend className="text-sm font-medium">Stand</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRODUCT_OPTIONS.map((o, i) => (
              <label key={o.value} className={chip}>
                <input
                  type="radio"
                  name={`${id}-product`}
                  value={o.value}
                  checked={q.product === o.value}
                  data-field={i === 0 ? "product" : undefined}
                  onChange={() => {
                    set("product", o.value);
                    track("select_product", { product: o.value, source: `quote-${source}` });
                  }}
                  className="sr-only"
                />
                {o.label}
              </label>
            ))}
          </div>
          {err("product")}
        </fieldset>

        <fieldset aria-describedby={described("quantity")}>
          <legend className="text-sm font-medium">Quantity</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {presets.map((n, i) => (
              <label key={n} className={chip}>
                <input
                  type="radio"
                  name={`${id}-qty`}
                  value={n}
                  checked={!custom && q.quantity === n}
                  data-field={i === 0 && !custom ? "quantity" : undefined}
                  onChange={() => {
                    setCustom(false);
                    set("quantity", n);
                    track("select_quantity", { quantity_bucket: quantityBucket(Number(n)), source });
                  }}
                  className="sr-only"
                />
                {n}
              </label>
            ))}
            <label className={chip}>
              <input
                type="radio"
                name={`${id}-qty`}
                value="custom"
                checked={custom}
                onChange={() => {
                  setCustom(true);
                  set("quantity", "");
                }}
                className="sr-only"
              />
              Custom
            </label>
          </div>
          {custom && (
            <div className="mt-3">
              <label htmlFor={fid("quantity")} className="sr-only">
                Custom quantity
              </label>
              <input
                id={fid("quantity")}
                data-field={custom ? "quantity" : undefined}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={`e.g. 250 (up to ${site.quote.maxQuantity.toLocaleString("en-IN")})`}
                value={q.quantity}
                onChange={(e) => set("quantity", e.target.value.replace(/[^\d]/g, ""))}
                onBlur={() =>
                  parseQuantity(q.quantity) !== null &&
                  track("select_quantity", { quantity_bucket: quantityBucket(parseQuantity(q.quantity)), source })
                }
                aria-invalid={!!errors.quantity}
                aria-describedby={described("quantity")}
                className="field max-w-60"
              />
            </div>
          )}
          {err("quantity")}
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={fid("businessName")} className="text-sm font-medium">
              Business name
            </label>
            <input
              id={fid("businessName")}
              data-field="businessName"
              autoComplete="organization"
              maxLength={LIMITS.name}
              value={q.businessName}
              onChange={(e) => set("businessName", e.target.value)}
              aria-invalid={!!errors.businessName}
              aria-describedby={described("businessName")}
              className="field mt-2"
            />
            {err("businessName")}
          </div>
          <div>
            <label htmlFor={fid("category")} className="text-sm font-medium">
              Business category
            </label>
            <select
              id={fid("category")}
              data-field="category"
              value={q.category}
              onChange={(e) => set("category", e.target.value)}
              className="field mt-2 bg-white/70"
            >
              <option value="">Select…</option>
              {site.quote.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {err("category")}
          </div>
          {brandingOffered && (
            <div>
              <label htmlFor={fid("branding")} className="text-sm font-medium">
                Custom branding
              </label>
              <select
                id={fid("branding")}
                data-field="branding"
                value={q.branding}
                onChange={(e) => set("branding", e.target.value as QuoteInput["branding"])}
                className="field mt-2 bg-white/70"
              >
                <option value="">Select…</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
                <option value="unsure">Not sure yet</option>
              </select>
            </div>
          )}
          <div>
            <label htmlFor={fid("city")} className="text-sm font-medium">
              Delivery city
            </label>
            <input
              id={fid("city")}
              data-field="city"
              autoComplete="address-level2"
              maxLength={LIMITS.city}
              value={q.city}
              onChange={(e) => set("city", e.target.value)}
              aria-invalid={!!errors.city}
              aria-describedby={described("city")}
              className="field mt-2"
            />
            {err("city")}
          </div>
        </div>

        <div>
          <label htmlFor={fid("notes")} className="text-sm font-medium">
            Additional requirements
          </label>
          <textarea
            id={fid("notes")}
            data-field="notes"
            rows={3}
            maxLength={LIMITS.notes}
            placeholder="Locations, timeline, artwork…"
            value={q.notes}
            onChange={(e) => set("notes", e.target.value)}
            aria-invalid={!!errors.notes}
            aria-describedby={described("notes")}
            className="field mt-2 py-3"
          />
          {err("notes")}
        </div>
      </div>

      <div className="flex flex-col">
        <figure className="flex-1 rounded-lg border border-ink-line bg-white/60 p-5">
          <figcaption className="text-sm font-medium text-ink-muted">Message preview</figcaption>
          <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-[0.9375rem] leading-relaxed">{message}</pre>
        </figure>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {channels.whatsapp ? (
            <a
              href={links.whatsapp!}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => onContact(e, "whatsapp")}
              className="btn bg-whatsapp text-white hover:bg-whatsapp/90"
            >
              <MessageCircle size={18} aria-hidden /> Send via WhatsApp
            </a>
          ) : (
            <button type="button" disabled className="btn border border-ink-line">
              <MessageCircle size={18} aria-hidden /> Send via WhatsApp
            </button>
          )}
          {channels.email ? (
            <a
              href={links.gmail!}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => onContact(e, "gmail")}
              className="btn-ink"
            >
              <Mail size={18} aria-hidden /> Send via Gmail
            </a>
          ) : (
            <button type="button" disabled className="btn border border-ink-line">
              <Mail size={18} aria-hidden /> Send via Gmail
            </button>
          )}
        </div>

        {channels.email && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <a href={links.mailto!} onClick={(e) => onContact(e, "mailto")} className="underline underline-offset-4">
              Open in another email app
            </a>
            <button type="button" className="inline-flex items-center gap-1.5 underline underline-offset-4" onClick={() => copy(message, "Message")}>
              <Copy size={14} aria-hidden /> Copy message
            </button>
            <button type="button" className="inline-flex items-center gap-1.5 underline underline-offset-4" onClick={() => copy(channels.email!, "Email address")}>
              <Copy size={14} aria-hidden /> Copy {channels.email}
            </button>
          </div>
        )}

        <div aria-live="polite" className="mt-4 min-h-6 text-sm text-ink-muted">
          {!channels.whatsapp && !channels.email && (
            <p className="text-danger">Contact details haven&rsquo;t been set up yet, so quotes can&rsquo;t be sent from this page.</p>
          )}
          {status?.kind === "opened" && (
            <p>
              {status.channel === "whatsapp" ? "WhatsApp" : status.channel === "gmail" ? "Gmail" : "Your email app"} should
              open with this message ready. It&rsquo;s only sent when you press Send there.
            </p>
          )}
          {status?.kind === "copied" && <p>{status.what} copied.</p>}
          {status?.kind === "copy-failed" && <p>Couldn&rsquo;t copy automatically — select the text in the preview and copy it.</p>}
          {(tooLong || status?.kind === "too-long") && (
            <p className="text-danger">This message is too long to open as a link. Shorten the notes, or copy the message and paste it into WhatsApp or your email.</p>
          )}
        </div>
      </div>
    </div>
  );
}
