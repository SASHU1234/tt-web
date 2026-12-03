"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { site } from "@/config/site";
import { contactChannels, whatsappUrl } from "@/lib/quote";
import { track } from "@/lib/analytics";

const GREETING = `Hello, I'd like to know more about ${site.brand.name} NFC review stands.`;

/** Floating WhatsApp shortcut. Hidden over the hero and the NFC story so it never covers the cinematic sections. */
export function FloatingWhatsApp() {
  const { whatsapp } = contactChannels();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!whatsapp) return;
    // Re-query on every check: the story section element is replaced after hydration,
    // so observers bound to the original node would miss it.
    let raf = 0;
    const check = () => {
      raf = 0;
      const over = [...document.querySelectorAll("#top, #how-it-works")].some((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
      });
      setShow(!over);
    };
    const schedule = () => (raf ||= requestAnimationFrame(check));
    schedule();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    return () => {
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, [whatsapp]);

  if (!whatsapp) return null;
  return (
    <a
      href={whatsappUrl(whatsapp, GREETING)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      onClick={() => track("click_whatsapp", { source: "floating", channel: "whatsapp" })}
      className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-whatsapp px-4 font-medium text-white shadow-lg transition-[opacity,transform] duration-200 hover:bg-whatsapp/90 sm:right-6 ${
        show ? "" : "pointer-events-none translate-y-3 opacity-0"
      }`}
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
    >
      <MessageCircle size={20} aria-hidden />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
