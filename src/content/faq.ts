import { site } from "../config/site.ts";

export type Faq = { q: string; a: string };

/**
 * Frequently asked questions. Platform facts are from official documentation
 * (Apple Core NFC: background tag reading); brand facts come from site config only.
 */
export const faqs: Faq[] = [
  {
    q: "How does the NFC stand work?",
    a: "Inside the stand is a small NFC tag that stores a link. When a phone with NFC is held close, it reads the link and offers to open it. The tag has no battery and does nothing on its own.",
  },
  {
    q: "Which phones work with it?",
    a:
      site.compatibility ??
      "iPhone XS and later read NFC tags in the background: the phone shows a notification and the customer taps it to open the link. Android phones with NFC can read the tag when NFC is switched on in settings; whether the link opens straight away or after a prompt depends on the phone. Phones without NFC can't read the tag.",
  },
  {
    q: "Do customers need an app?",
    a: "No. Reading the tag uses the phone's built-in NFC support, and the review page opens in the browser or Google Maps.",
  },
  {
    q: "How is my Google review link set up?",
    a: "You send us your business's Google review link and we encode it on the tag before dispatch. The stand only opens the review page — the customer decides whether to leave a review and what rating to give.",
  },
  {
    q: "What is the difference between the two stands?",
    a: "Both open your review page with a tap. NFC + QR adds a printed QR code that opens your ordering page.",
  },
  {
    q: "How does QR ordering work?",
    a: "Customers scan the printed QR code with their phone camera and your ordering page opens. The ordering link is separate from the review link, so each does one job.",
  },
  {
    q: "How do I get a price?",
    a: "Request a quote with the stand, quantity and delivery city. The message opens in WhatsApp or Gmail for you to send, and we reply with pricing and delivery details. There is no online checkout.",
  },
  {
    q: "Can I order for several locations?",
    a: "Yes — ask for one quotation covering every outlet. Each stand is encoded with the review link for its own location.",
  },
  {
    q: "Can the stand carry my branding?",
    a:
      site.customization.offered && site.customization.options.length
        ? `Custom branding options: ${site.customization.options.join(", ")}.`
        : "Mention it in your quote request and we'll confirm what's possible for your order.",
  },
  ...(site.delivery ? [{ q: "How long does delivery take?", a: site.delivery }] : []),
];
