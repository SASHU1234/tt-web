"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { findProduct } from "@/config/site";
import { track } from "@/lib/analytics";
import type { QuoteProduct } from "@/lib/quote";
import { RequestQuote } from "./RequestQuote";

type Open = { product: QuoteProduct | ""; quantity: string; source: string; key: number };

/**
 * One modal quote sheet for the whole site. Any element with `data-quote` opens it:
 *   data-quote="nfc" | "nfc-qr" | "both" | ""   preselected stand
 *   data-quote-qty="25" | "custom"              optional quantity preset
 *   data-quote-source="header"                  analytics source label
 * The elements are plain links to /#quote, so they still work without JavaScript.
 */
export function QuoteDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Open | null>(null);

  useEffect(() => {
    // Safari doesn't focus links on click, so the native "return focus" has nothing to return to.
    let opener: HTMLElement | null = null;
    const onClose = () => opener?.focus();
    dialog.current?.addEventListener("close", onClose);
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = (e.target as Element).closest?.("[data-quote]");
      const d = dialog.current;
      if (!el || !d || typeof d.showModal !== "function") return;
      e.preventDefault();
      opener = el as HTMLElement;
      const raw = el.getAttribute("data-quote") ?? "";
      const product = raw === "both" || findProduct(raw) ? (raw as QuoteProduct) : "";
      const source = el.getAttribute("data-quote-source") ?? "page";
      setOpen((prev) => ({ product, quantity: el.getAttribute("data-quote-qty") ?? "", source, key: (prev?.key ?? 0) + 1 }));
      if (!d.open) d.showModal();
      track("open_quote", { product, source });
      if (source === "bulk") track("click_bulk_enquiry", { source });
    };
    document.addEventListener("click", onClick);
    const d = dialog.current;
    return () => {
      document.removeEventListener("click", onClick);
      d?.removeEventListener("close", onClose);
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="quote-dialog-title"
      onClick={(e) => e.target === dialog.current && dialog.current.close()} // backdrop click
      className="sheet m-0 mt-auto max-h-[92svh] w-full max-w-none overflow-y-auto rounded-t-lg bg-paper p-0 text-ink sm:m-auto sm:max-h-[88svh] sm:w-[min(64rem,calc(100%-2rem))] sm:rounded-lg"
    >
      <div className="p-5 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 id="quote-dialog-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Request a quote
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Pick a stand and quantity. You send the message yourself, from WhatsApp or Gmail.
            </p>
          </div>
          <button type="button" className="icon-btn -mr-2 shrink-0" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden />
          </button>
        </div>
        {open && <RequestQuote key={open.key} initialProduct={open.product} initialQuantity={open.quantity} source={open.source} />}
      </div>
    </dialog>
  );
}
