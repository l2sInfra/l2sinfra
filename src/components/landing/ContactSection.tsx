import { m } from "framer-motion";
import { MapPin, Phone, Mail, Clock, MessageCircle } from "lucide-react";
import { EnquiryForm } from "@/components/landing/EnquiryForm";
import { useSiteContact, whatsappLink } from "@/lib/site-contact";

export function ContactSection() {
  const contact = useSiteContact();

  return (
    <section id="contact" className="section-padding bg-background">
      <div className="max-w-7xl mx-auto">
        <m.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <p className="text-gold-ink text-sm font-semibold tracking-[0.3em] uppercase mb-4">Contact Us</p>
          <h2 className="font-heading text-3xl md:text-5xl font-bold text-foreground">
            Begin Your Luxury{" "}
            <span className="text-gradient-gold">Property Journey</span>
          </h2>
        </m.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Form */}
          <m.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            {/* Both sides of the deal, one form. The switch is shown here
                because a homepage visitor has declared nothing yet. */}
            <EnquiryForm mode="buy" allowModeSwitch />
          </m.div>

          {/* Contact Info */}
          <m.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="space-y-8"
          >
            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <MapPin size={20} className="text-gold-ink mt-1 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">Office Address</p>
                  <p className="text-muted-foreground text-sm">{contact.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Phone size={20} className="text-gold-ink mt-1 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">Phone</p>
                  <a href={`tel:${contact.phoneE164}`} className="text-muted-foreground text-sm hover:text-gold-ink transition-colors">{contact.phoneDisplay}</a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <MessageCircle size={20} className="text-gold-ink mt-1 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">WhatsApp</p>
                  <a href={whatsappLink(undefined, contact.whatsapp)} target="_blank" rel="noopener noreferrer" className="text-muted-foreground text-sm hover:text-gold-ink transition-colors">
                    {contact.phoneDisplay}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Mail size={20} className="text-gold-ink mt-1 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">Email</p>
                  <a href={`mailto:${contact.email}`} className="text-muted-foreground text-sm hover:text-gold-ink transition-colors">{contact.email}</a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Clock size={20} className="text-gold-ink mt-1 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">Business Hours</p>
                  <p className="text-muted-foreground text-sm">{contact.hours}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-border h-64">
              <iframe
                src={"https://www.google.com/maps?q=M3M+Cornerwalk+Sector+74+Gurgaon&output=embed"}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="L2S Infra office location — R5-UGF-13, M3M Cornerwalk, Sector 74, Gurgaon"
              />
            </div>
          </m.div>
        </div>
      </div>
    </section>
  );
}
