import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EnquiryForm } from "./EnquiryForm";

/**
 * What the form actually sends.
 *
 * The interesting failures here are not rendering ones — they are rows the
 * database refuses. The old buyer form gated on budget and email, which the
 * row-level policy also required, so the two agreed; migration 0011 drops those
 * clauses and this form stops asking. If either side moves without the other,
 * a visitor fills the form in, the insert fails, and they are told to telephone
 * instead. That is the defect 0007 fixed for sellers, so these tests assert the
 * payload shape rather than trusting that the two stay in step.
 */

const inserted: Record<string, unknown>[] = [];
let insertError: { message: string; code?: string } | null = null;

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      insert: (payload: Record<string, unknown>) => {
        inserted.push(payload);
        return Promise.resolve({ error: insertError });
      },
    }),
    functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));


/**
 * Enough of user-event for this file. Adding the package for type, click and
 * selectOptions was not worth a dependency.
 */
const act = {
  type(el: HTMLElement, value: string) {
    fireEvent.change(el, { target: { value } });
  },
  click(el: HTMLElement) {
    fireEvent.click(el);
  },
  select(el: HTMLElement, value: string) {
    fireEvent.change(el, { target: { value } });
  },
};

function mount(ui: React.ReactElement, url = "/") {
  return render(<MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter>);
}

beforeEach(() => {
  inserted.length = 0;
  insertError = null;
  vi.clearAllMocks();
});

describe("what the form asks for", () => {
  it("asks three questions up front in buying mode, not eight", () => {
    mount(<EnquiryForm mode="buy" allowModeSwitch />);
    // Visible and required.
    expect(screen.getByLabelText(/Your name/)).toBeRequired();
    expect(screen.getByLabelText(/Phone or WhatsApp/)).toBeRequired();
    expect(screen.getByLabelText(/What are you looking for/)).toBeRequired();
    // Visible, but not required.
    expect(screen.getByLabelText("Email")).not.toBeRequired();
    // Collapsed until asked for. Present in the DOM but hidden, rather than
    // unmounted, so collapsing the panel does not discard what was typed.
    expect(screen.getByLabelText("Budget range")).not.toBeVisible();
    expect(screen.getByLabelText("Preferred location")).not.toBeVisible();
  });

  it("asks where the property is, not for a budget, in selling mode", () => {
    mount(<EnquiryForm mode="sell" />);
    expect(screen.getByLabelText(/Where is the property/)).toBeRequired();
    expect(screen.queryByLabelText(/What are you looking for/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Budget range")).not.toBeInTheDocument();
  });

  it("hides the buying/selling switch where the page already decided", () => {
    mount(<EnquiryForm mode="sell" />);
    expect(screen.queryByRole("radio", { name: "Buying" })).not.toBeInTheDocument();

    mount(<EnquiryForm mode="buy" allowModeSwitch />);
    expect(screen.getByRole("radio", { name: "Buying" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Selling" })).not.toBeChecked();
  });

  it("swaps the question set when the switch is used", async () => {
    mount(<EnquiryForm mode="buy" allowModeSwitch />);
    act.click(screen.getByRole("radio", { name: "Selling" }));
    expect(screen.getByLabelText(/Where is the property/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/What are you looking for/)).not.toBeInTheDocument();
  });

  it("keeps what was typed in the optional panel when it is collapsed again", () => {
    mount(<EnquiryForm mode="buy" allowModeSwitch />);
    act.click(screen.getByRole("button", { name: /Add detail/ }));
    act.select(screen.getByLabelText("Budget range"), "\u20b95 \u2013 10 Cr");
    // Collapse, reopen.
    act.click(screen.getByRole("button", { name: /Add detail/ }));
    act.click(screen.getByRole("button", { name: /Add detail/ }));
    expect(screen.getByLabelText("Budget range")).toHaveValue("\u20b95 \u2013 10 Cr");
  });

  it("reveals the optional questions on request", async () => {
    mount(<EnquiryForm mode="buy" allowModeSwitch />);
    const disclosure = screen.getByRole("button", { name: /Add detail/ });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    act.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Budget range")).toBeInTheDocument();
  });
});

describe("what the form sends", () => {
  async function fillAndSubmit(mode: "buy" | "sell", url = "/") {
    mount(<EnquiryForm mode={mode} allowModeSwitch={mode === "buy"} />, url);
    act.type(screen.getByLabelText(/Your name/), "Asha Menon");
    act.type(screen.getByLabelText(/Phone or WhatsApp/), "919812345678");
    if (mode === "buy") {
      act.select(screen.getByLabelText(/What are you looking for/), "Luxury Residential");
    } else {
      act.select(screen.getByLabelText(/Where is the property/), "Golf Course Road");
    }
    act.click(screen.getByLabelText(/I'd like L2S Infra to contact me/));
    act.click(screen.getByRole("button", { name: /Request a callback|Get my sector comparables/ }));
    await waitFor(() => expect(inserted).toHaveLength(1));
    return inserted[0];
  }

  it("sends a buyer with no email and no budget — the case 0011 unblocks", async () => {
    const row = await fillAndSubmit("buy");
    expect(row).toMatchObject({
      full_name: "Asha Menon",
      email: null,
      budget_range: null,
      enquiry_type: "buy",
      property_interest: "Luxury Residential",
      status: "new",
      source: "website",
    });
  });

  it("sends a seller with the corridor on both fields and no budget", async () => {
    const row = await fillAndSubmit("sell");
    expect(row).toMatchObject({
      enquiry_type: "sell",
      property_interest: "Selling — Golf Course Road",
      preferred_location: "Golf Course Road",
      budget_range: null,
    });
  });

  it("sends empty optional fields as null, never as an empty string", async () => {
    // "" is not the same as absent: the column and the policy both read null as
    // "not provided", and an empty string as a provided empty value.
    const row = await fillAndSubmit("buy");
    for (const key of ["email", "budget_range", "preferred_location", "message"]) {
      expect(row[key], `${key} should be null, not ""`).toBeNull();
    }
  });

  it("refuses to submit without consent", async () => {
    mount(<EnquiryForm mode="buy" allowModeSwitch />);
    act.type(screen.getByLabelText(/Your name/), "Asha Menon");
    act.type(screen.getByLabelText(/Phone or WhatsApp/), "919812345678");
    act.select(screen.getByLabelText(/What are you looking for/), "Luxury Residential");
    act.click(screen.getByRole("button", { name: /Request a callback/ }));
    expect(inserted).toHaveLength(0);
  });

  it("keeps what was typed when the insert fails", async () => {
    insertError = { message: "network" };
    mount(<EnquiryForm mode="buy" allowModeSwitch />);
    act.type(screen.getByLabelText(/Your name/), "Asha Menon");
    act.type(screen.getByLabelText(/Phone or WhatsApp/), "919812345678");
    act.select(screen.getByLabelText(/What are you looking for/), "Luxury Residential");
    act.click(screen.getByLabelText(/I'd like L2S Infra to contact me/));
    act.click(screen.getByRole("button", { name: /Request a callback/ }));
    await waitFor(() => expect(inserted).toHaveLength(1));
    // Never promise to be in touch with nothing to be in touch with.
    expect(screen.getByLabelText(/Your name/)).toHaveValue("Asha Menon");
  });
});

describe("a listing-specific enquiry", () => {
  it("records which listing prompted it", async () => {
    mount(<EnquiryForm mode="buy" allowModeSwitch />, "/?property=DLF%20The%20Arbour");
    expect(screen.getByText("DLF The Arbour")).toBeInTheDocument();

    act.type(screen.getByLabelText(/Your name/), "Asha Menon");
    act.type(screen.getByLabelText(/Phone or WhatsApp/), "919812345678");
    act.click(screen.getByLabelText(/I'd like L2S Infra to contact me/));
    act.click(screen.getByRole("button", { name: /Request a callback/ }));
    await waitFor(() => expect(inserted).toHaveLength(1));
    expect(inserted[0].property_interest).toBe("Enquiry — DLF The Arbour");
  });

  it("truncates AFTER composing, so a long title cannot breach the 120-char limit", async () => {
    // The old form sliced the title to 120 and then prefixed "Enquiry — ",
    // giving 130 characters. The policy caps property_interest at 120, so a
    // listing with a long title made the prefilled form fail on submit.
    const longTitle = "A".repeat(200);
    mount(<EnquiryForm mode="buy" allowModeSwitch />, `/?property=${longTitle}`);

    act.type(screen.getByLabelText(/Your name/), "Asha Menon");
    act.type(screen.getByLabelText(/Phone or WhatsApp/), "919812345678");
    act.click(screen.getByLabelText(/I'd like L2S Infra to contact me/));
    act.click(screen.getByRole("button", { name: /Request a callback/ }));
    await waitFor(() => expect(inserted).toHaveLength(1));

    const interest = inserted[0].property_interest as string;
    expect(interest.length).toBeLessThanOrEqual(120);
    expect(interest.startsWith("Enquiry — ")).toBe(true);
  });
});
