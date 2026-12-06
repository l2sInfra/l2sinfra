import { Phone, MessageCircle } from "lucide-react";
import { useSiteContact, whatsappLink } from "@/lib/site-contact";

/**
 * The always-available way to reach a person, on every public page.
 *
 * It replaces a bare green circle that carried no label at all — an icon in a
 * coloured disc, which asks the visitor to already know what it does. And it
 * existed on only two of the six public pages: a visitor reading a property
 * listing, the page where someone is most likely to want to phone, had nothing
 * fixed on screen, and on a narrow viewport that listing's contact sidebar
 * stacks below the entire page.
 *
 * Two shapes, because the two viewports have different problems:
 *
 *  - NARROW: a bar across the bottom, Call and WhatsApp as equal thumb-sized
 *    targets. Reaching anyone previously meant scrolling to the footer.
 *  - WIDE: a labelled pill, bottom right, where the circle used to be. The
 *    navbar already carries a Contact button up top, so this only needs to be
 *    present, not loud.
 *
 * The WhatsApp mark keeps its own green rather than taking the brand's gold:
 * it is doing recognition work, and that green is the most legible "message a
 * human" signal available. The surrounding pill is the brand's own frosted
 * `.glass`, so it reads as considered rather than as a bolted-on plugin.
 *
 * No entrance animation on purpose. This is the one element that must be
 * obvious the instant the page paints, so it does not wait to fade in; motion
 * here is confined to press and hover feedback.
 */
export function ContactDock() {
  const contact = useSiteContact();
  const wa = whatsappLink(
    "Hi — I found you on l2sinfra.com and would like to talk about a property.",
    contact.whatsapp,
  );

  return (
    <>
      {/* Keeps the bar from covering the end of the page — the submit button of
          the enquiry form, and the footer's own links. In normal flow at the
          very end of the document, so it adds height rather than overlapping. */}
      <div aria-hidden="true" className="h-[4.5rem] sm:hidden" />

      {/* NARROW — the bottom bar. z-40 stays under the navbar's z-50 so the
          mobile menu, when open, is never fought by this. */}
      <nav
        aria-label="Contact L2S Infra"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 glass border-t border-border pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="grid grid-cols-2 gap-2 p-2">
          <a
            href={`tel:${contact.phoneE164}`}
            className="flex items-center justify-center gap-2 min-h-[48px] rounded-lg bg-secondary text-secondary-foreground font-semibold text-sm active:scale-[0.98] transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Phone size={18} aria-hidden="true" />
            Call us
          </a>
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 min-h-[48px] rounded-lg bg-[hsl(142,70%,40%)] text-white font-semibold text-sm active:scale-[0.98] transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <MessageCircle size={18} aria-hidden="true" />
            WhatsApp
          </a>
        </div>
      </nav>

      {/* WIDE — the labelled pill. */}
      <a
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        className="hidden sm:flex fixed bottom-6 right-6 z-40 items-center gap-3 glass rounded-full pl-2 pr-5 py-2 ring-1 ring-gold/40 hover-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <span
          aria-hidden="true"
          className="flex items-center justify-center w-10 h-10 rounded-full bg-[hsl(142,70%,40%)] text-white shrink-0"
        >
          <MessageCircle size={22} aria-hidden="true" />
        </span>
        <span className="text-foreground font-semibold text-sm whitespace-nowrap">
          Chat with us
        </span>
      </a>
    </>
  );
}
