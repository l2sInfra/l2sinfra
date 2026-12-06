import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ChevronDown } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { EnquiryType } from "@/lib/database.types";
import { useSiteContact, whatsappLink } from "@/lib/site-contact";

/**
 * One enquiry form for both sides of the deal.
 *
 * There were two: a buyer form on the homepage and a seller form on /sell.
 * They shared a table, a honeypot, a consent line, an error path and most of
 * their markup, and had drifted apart anyway — one escaped its own JSON-LD and
 * the other didn't, one gated on budget and the other had a comment explaining
 * why gating on budget lost half the business.
 *
 * `mode` picks which questions are asked. `allowModeSwitch` shows the
 * Buying/Selling control: true on the homepage, where a visitor has declared
 * nothing, and false on /sell, where the entire page is a seller argument and
 * offering to switch would undo it.
 *
 * THREE REQUIRED FIELDS, in both modes: name, phone, and the one question that
 * says what this is about. Everything else is optional and collapsed, because
 * the point is to start a conversation, not to qualify someone before they
 * have spoken to anyone. Email is optional too (migration 0011) — the RLS
 * policy used to reject a buyer who left it blank, which is the same defect
 * that rejected sellers until 0007.
 */

const BUDGETS = ["₹2 – 5 Cr", "₹5 – 10 Cr", "₹10 – 25 Cr", "₹25 – 50 Cr", "₹50 Cr+"];

const INTERESTS = [
  "Luxury Residential",
  "Premium Commercial",
  "Lands & Plots",
  "Farm Houses",
  "Investment Portfolio",
];

const LOCATIONS = [
  "Gurgaon — Golf Course Road",
  "Gurgaon — Golf Course Extension",
  "Gurgaon — Dwarka Expressway",
  "Gurgaon — Sohna Road",
  "Gurgaon — New Gurgaon",
  "Delhi",
];

const CORRIDORS = [
  "Golf Course Road",
  "Golf Course Extension Road",
  "Dwarka Expressway",
  "Sohna Road / South Gurgaon",
  "New Gurgaon",
  "Delhi",
  "Somewhere else in NCR",
];

const TIMELINES = [
  "As soon as I can get the right price",
  "Within 3 months",
  "Within 6–12 months",
  "Just want to know what it's worth",
];

/** PostgREST rejects property_interest over 120 chars; see migration 0008. */
const INTEREST_MAX = 120;

interface FormState {
  full_name: string;
  phone: string;
  email: string;
  message: string;
  // Buying
  property_interest: string;
  budget_range: string;
  preferred_location: string;
  // Selling
  corridor: string;
  project: string;
  configuration: string;
  timeline: string;
}

const EMPTY: FormState = {
  full_name: "",
  phone: "",
  email: "",
  message: "",
  property_interest: "",
  budget_range: "",
  preferred_location: "",
  corridor: "",
  project: "",
  configuration: "",
  timeline: "",
};

export interface EnquiryFormProps {
  mode: EnquiryType;
  /** Show the Buying/Selling control. Off where the page already decided. */
  allowModeSwitch?: boolean;
}

export function EnquiryForm({ mode: initialMode, allowModeSwitch = false }: EnquiryFormProps) {
  const contact = useSiteContact();
  const [mode, setMode] = useState<EnquiryType>(initialMode);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [agreed, setAgreed] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [loading, setLoading] = useState(false);
  // Honeypot — hidden from people, filled by bots. See send-lead-email.
  const [company, setCompany] = useState("");

  // Property pages link to /?property=<title>#contact, so an enquiry records
  // the listing that prompted it instead of arriving anonymous.
  const [searchParams] = useSearchParams();
  const aboutProperty = searchParams.get("property")?.slice(0, INTEREST_MAX) || "";

  useEffect(() => {
    if (aboutProperty) {
      setMode("buy");
      setForm((prev) => ({ ...prev, property_interest: "Specific listing" }));
    }
  }, [aboutProperty]);

  const set = (field: keyof FormState, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const buying = mode === "buy";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      toast.error("Please tick the consent box so we're allowed to contact you.");
      return;
    }
    if (buying && !form.property_interest) {
      toast.error("Please tell us what you're looking for.");
      return;
    }
    if (!buying && !form.corridor) {
      toast.error("Please tell us roughly where the property is.");
      return;
    }
    setLoading(true);

    // Composed, THEN truncated. Prefixing a 120-char title with "Enquiry — "
    // produced 130 characters, which the row-level policy rejects — so a
    // listing with a long title made the prefilled form fail on submit.
    const interest = buying
      ? (aboutProperty ? `Enquiry — ${aboutProperty}` : form.property_interest).slice(0, INTEREST_MAX)
      : `Selling — ${form.corridor}`.slice(0, INTEREST_MAX);

    const sellerDetail = [
      form.project && `Project/society: ${form.project}`,
      form.configuration && `Configuration: ${form.configuration}`,
      form.timeline && `Timeline: ${form.timeline}`,
      form.message && `Notes: ${form.message}`,
    ]
      .filter(Boolean)
      .join("\n");

    const payload = {
      full_name: form.full_name,
      // An untouched input gives "", which is not the same as absent. Null so
      // the column and the policy both read it as "not provided".
      email: form.email.trim() || null,
      phone: form.phone,
      property_interest: interest,
      // A seller has a property, not a budget. See migration 0002.
      budget_range: buying ? form.budget_range || null : null,
      preferred_location: (buying ? form.preferred_location : form.corridor) || null,
      message: (buying ? form.message : sellerDetail) || null,
      enquiry_type: mode,
      status: "new" as const,
      source: "website" as const,
    };

    const { error } = await supabase.from("leads").insert(payload);

    // The saved row is the record of truth. If it didn't save, say so and keep
    // what they typed — never promise to be in touch with nothing to be in
    // touch with.
    if (error) {
      console.error("Lead insert failed:", error);
      setLoading(false);
      toast.error(
        `We couldn't send that just now. Please call or WhatsApp us on ${contact.phoneDisplay} and we'll pick it up straight away.`,
        { duration: 10000 },
      );
      return;
    }

    // Fire-and-forget: the lead is saved, so a failed notification must not
    // read to the visitor as a failed submission.
    supabase.functions
      .invoke("send-lead-email", {
        body: {
          full_name: form.full_name,
          // "" rather than a stand-in string: the notifier decides how an
          // absent value reads ("Not specified"), and it validates the email
          // format when one is given — so "Not provided" failed that check
          // and silently cancelled the whole notification.
          email: form.email.trim(),
          phone: form.phone,
          property_interest: buying ? interest : `SELLER — ${form.corridor}`,
          budget_range: buying ? form.budget_range : "n/a (seller)",
          preferred_location: buying ? form.preferred_location : form.corridor,
          message: buying ? form.message : sellerDetail,
          company,
        },
      })
      .catch((err) => console.error("Email function error:", err));

    toast.success(
      buying
        ? "Thank you — we'll come back to you within 24 hours."
        : "Thank you — we'll come back to you with comparables for your sector.",
    );
    setForm(EMPTY);
    setAgreed(false);
    setShowDetail(false);
    setLoading(false);
  };

  const inp =
    "w-full border border-border rounded-lg px-4 py-3 text-sm bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1";
  const lbl = "block text-sm font-medium text-foreground mb-2";
  // Placeholder-as-label fails WCAG 1.3.1 and 3.3.2 — it vanishes the moment
  // someone types, taking the required marker with it, and <select> takes no
  // placeholder at all.
  const req = <span className="text-gold-ink" aria-hidden="true"> *</span>;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {allowModeSwitch && (
        <fieldset>
          <legend className={lbl}>Are you buying or selling?</legend>
          <div className="flex gap-2">
            {(["buy", "sell"] as const).map((m) => (
              <label
                key={m}
                className={`flex-1 cursor-pointer rounded-lg border px-4 py-3 text-sm font-medium text-center transition-colors ${
                  mode === m
                    ? "border-gold-ink bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                <input
                  type="radio"
                  name="enquiry-mode"
                  value={m}
                  checked={mode === m}
                  onChange={() => setMode(m)}
                  className="sr-only"
                />
                {m === "buy" ? "Buying" : "Selling"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {aboutProperty && (
        <div className="bg-muted border border-border rounded-lg px-4 py-3 text-sm">
          <span className="text-muted-foreground">Enquiring about </span>
          <span className="text-foreground font-medium">{aboutProperty}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="e-name" className={lbl}>Your name{req}</label>
          <input
            id="e-name" type="text" required autoComplete="name" maxLength={100}
            value={form.full_name} onChange={(e) => set("full_name", e.target.value)} className={inp}
          />
        </div>
        <div>
          <label htmlFor="e-phone" className={lbl}>Phone or WhatsApp{req}</label>
          <input
            id="e-phone" type="tel" required autoComplete="tel" maxLength={20}
            value={form.phone} onChange={(e) => set("phone", e.target.value)} className={inp}
          />
        </div>
      </div>

      {buying ? (
        <div>
          <label htmlFor="e-interest" className={lbl}>What are you looking for?{req}</label>
          <select
            id="e-interest" required value={form.property_interest}
            onChange={(e) => set("property_interest", e.target.value)} className={inp}
          >
            <option value="">Please choose</option>
            {aboutProperty && <option value="Specific listing">This listing</option>}
            {INTERESTS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      ) : (
        <div>
          <label htmlFor="e-corridor" className={lbl}>Where is the property?{req}</label>
          <select
            id="e-corridor" required value={form.corridor}
            onChange={(e) => set("corridor", e.target.value)} className={inp}
          >
            <option value="">Choose a corridor</option>
            {CORRIDORS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="e-email" className={lbl}>Email</label>
        <input
          id="e-email" type="email" autoComplete="email" maxLength={255}
          value={form.email} onChange={(e) => set("email", e.target.value)} className={inp}
        />
      </div>

      {/* The qualification questions, collapsed. Asking for a budget before a
          conversation is what lost half the seller business; asking for it
          after someone has decided to get in touch costs nothing. */}
      <div>
        <button
          type="button"
          onClick={() => setShowDetail((v) => !v)}
          aria-expanded={showDetail}
          aria-controls="e-detail"
          className="flex items-center gap-2 text-sm text-gold-ink hover:underline"
        >
          <ChevronDown
            size={16}
            className={`transition-transform ${showDetail ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
          Add detail — it makes our first call more useful
        </button>

        <div id="e-detail" hidden={!showDetail} className="space-y-5 pt-5">
          {buying ? (
            <>
              <div>
                <label htmlFor="e-budget" className={lbl}>Budget range</label>
                <select id="e-budget" value={form.budget_range} onChange={(e) => set("budget_range", e.target.value)} className={inp}>
                  <option value="">Rather not say yet</option>
                  {BUDGETS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="e-location" className={lbl}>Preferred location</label>
                <select id="e-location" value={form.preferred_location} onChange={(e) => set("preferred_location", e.target.value)} className={inp}>
                  <option value="">No preference yet</option>
                  {LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="e-project" className={lbl}>Project or society</label>
                  <input id="e-project" type="text" maxLength={120} placeholder="e.g. DLF The Arbour" value={form.project} onChange={(e) => set("project", e.target.value)} className={inp} />
                </div>
                <div>
                  <label htmlFor="e-config" className={lbl}>Configuration and size</label>
                  <input id="e-config" type="text" maxLength={80} placeholder="e.g. 4 BHK, 3,200 sq ft" value={form.configuration} onChange={(e) => set("configuration", e.target.value)} className={inp} />
                </div>
              </div>
              <div>
                <label htmlFor="e-timeline" className={lbl}>When are you looking to sell?</label>
                <select id="e-timeline" value={form.timeline} onChange={(e) => set("timeline", e.target.value)} className={inp}>
                  <option value="">No particular timeline</option>
                  {TIMELINES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </>
          )}
          <div>
            <label htmlFor="e-message" className={lbl}>Anything we should know</label>
            <textarea id="e-message" rows={3} maxLength={1000} value={form.message} onChange={(e) => set("message", e.target.value)} className={`${inp} resize-none`} />
          </div>
        </div>
      </div>

      {/* Honeypot. Hidden from assistive tech and from sighted users. */}
      <div aria-hidden="true" className="absolute left-[-9999px] w-px h-px overflow-hidden">
        <label htmlFor="e-company">Company (leave blank)</label>
        <input id="e-company" name="company" type="text" tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
      </div>

      <div className="flex items-start gap-2 text-sm text-muted-foreground">
        <input
          id="e-consent" type="checkbox" checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-1 accent-primary w-4 h-4"
        />
        <label htmlFor="e-consent" className="cursor-pointer">
          I'd like L2S Infra to contact me about this enquiry. We don't sell or
          share your details.
        </label>
        <Link to="/privacy-policy" target="_blank" className="text-gold-ink hover:underline shrink-0">
          Privacy policy
        </Link>
      </div>

      {!buying && (
        <div className="bg-muted border border-border rounded-lg p-5">
          <p className="text-foreground text-sm font-medium mb-1">What happens next</p>
          <p className="text-muted-foreground text-sm">
            One of us calls you — not a call centre. Then we send you what
            comparable units in your sector actually transacted for, so you can
            see the number before you decide anything. No fee for that
            conversation.
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-primary text-primary-foreground py-4 rounded-lg font-semibold text-sm hover:bg-gold-light transition-colors disabled:opacity-50 min-h-[44px]"
      >
        {loading
          ? "Sending…"
          : buying
            ? "Request a callback"
            : "Get my sector comparables"}
      </button>

      <p className="text-muted-foreground text-sm text-center">
        Or{" "}
        <a
          href={whatsappLink(
            buying
              ? "Hi — I'm looking to buy a property. "
              : "Hi — I'm looking to sell a property. Project/sector: ",
            contact.whatsapp,
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="text-gold-ink hover:underline"
        >
          message us on WhatsApp
        </a>{" "}
        or call {contact.phoneDisplay}.
      </p>
    </form>
  );
}
