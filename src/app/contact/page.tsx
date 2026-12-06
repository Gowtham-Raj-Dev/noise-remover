import { Mail, MessageCircle } from "lucide-react";
import { InfoPage } from "@/components/Sections";
import { CONTACT_EMAIL, WHATSAPP_URL } from "@/components/ContactLinks";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Contact",
  description: "Contact the maker of Noise Remover for feedback, bug reports or feature ideas, by email or WhatsApp.",
  path: "/contact/",
});

export default function ContactPage() {
  return (
    <InfoPage title="Contact" intro="Found a bug, have a file that didn't clean well, or want a new audio tool? We'd love to hear it.">
      <div className="not-prose mt-2 grid gap-3 sm:grid-cols-2">
        <a href={`mailto:${CONTACT_EMAIL}`} className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--fg)] text-white">
            <Mail className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-[15px] font-bold text-[color:var(--fg)]">Email</span>
            <span className="block text-[13.5px] text-[color:var(--muted)]">{CONTACT_EMAIL}</span>
          </span>
        </a>
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#25D366] text-white">
            <MessageCircle className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-[15px] font-bold text-[color:var(--fg)]">WhatsApp</span>
            <span className="block text-[13.5px] text-[color:var(--muted)]">Chat with Gowtham</span>
          </span>
        </a>
      </div>
      <p>
        Your files are never uploaded, so we can&apos;t see them. If a recording doesn&apos;t clean well, tell us what
        kind of noise it has and which engine and strength you used.
      </p>
    </InfoPage>
  );
}
