import { StandIllustration } from "@/components/three/StandIllustration";
import { StoryExperience } from "@/components/three/story/StoryExperience";

const beats = [
  { title: "Bring your phone close.", body: "The customer holds their phone near the stand." },
  { title: "One simple tap.", body: "The phone reads the NFC tag and shows a notification." },
  { title: "Open the review page.", body: "Tapping the notification opens your Google review page." },
  {
    title: "Let your customers share their experience.",
    body: "They write a review in their own words, if they choose to.",
  },
];

/**
 * NFC story. Capable browsers get the scroll-driven 3D version (StoryExperience);
 * the server render, reduced-motion users and no-WebGL devices get this static layout.
 */
export function NfcStory() {
  return <StoryExperience fallback={<StaticStory />} />;
}

function StaticStory() {
  return (
    <section id="how-it-works" aria-labelledby="story-title" className="bg-bg py-section">
      <div className="page">
        <h2 id="story-title" className="max-w-3xl text-title font-semibold">
          From a tap to a review page in seconds.
        </h2>

        <div className="mt-16 grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="relative aspect-[5/6] overflow-hidden rounded-lg border border-line bg-bg-2">
              <StandIllustration variant="nfc" className="absolute inset-0 size-full p-10" />
            </div>
            <p className="label mt-3 text-fg-muted">
              Illustrative demonstration. Not a live NFC reader.
            </p>
          </div>

          <ol className="flex flex-col">
            {beats.map((beat, i) => (
              <li
                key={beat.title}
                className="flex min-h-[40vh] flex-col justify-center border-t border-line py-10 last:border-b"
              >
                <span className="label text-fg-muted">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 text-[clamp(1.75rem,1.2rem+2vw,3rem)] font-semibold leading-tight tracking-tight">
                  {beat.title}
                </h3>
                <p className="mt-3 max-w-md text-lead text-fg-muted">{beat.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
