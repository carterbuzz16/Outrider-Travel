import Link from "next/link";
import Logo from "./Logo";
import Button from "./Button";
import SectionDivider from "./SectionDivider";
import FooterSignup from "./FooterSignup";
import { BOOKINGS_OPEN } from "@/lib/booking-window";
import { ACCOUNT_LINK } from "./nav-links";
import { CONTACT, LEGAL_NAME } from "@/lib/site-content";
import { LEGAL_DOCUMENTS } from "@/lib/legal";
import { SKI, SPRING_BREAK_LINE } from "@/lib/trip-lines";

/**
 * Footer — the back of the ticket.
 *
 * Set on espresso, opened with a perforation, and organized like the reverse of
 * a printed travel document: the lockup and the definition of the name on the
 * left, three short link columns, then a ruled-off line of fine print with the
 * stamped issue line at the far right.
 *
 * The lockup is plain Outrider since 3 November 2026. It was the Ski Club one,
 * and a footer under every page cannot say SKI CLUB now the company also runs
 * spring break.
 */

type Column = {
  heading: string;
  links: { label: string; href: string; external?: boolean }[];
};

const COLUMNS: Column[] = [
  {
    heading: "Trips",
    links: [
      // Custom trips first (1 December 2026): the main lead source.
      { label: "Plan your trip", href: "/plan" },
      { label: "How planning works", href: "/plan/how-it-works" },
      { label: "Trip ideas", href: "/ideas" },
      { label: "Club trips", href: "/trips" },
      { label: SKI.place, href: SKI.path },
      { label: SPRING_BREAK_LINE.name, href: SPRING_BREAK_LINE.path },
      { label: "Destinations", href: "/destinations" },
      { label: "Join the list", href: "/waitlist" },
      { label: "About Outrider", href: "/about" },
      { label: "Become an ambassador", href: "/ambassador" },
      // Straight to the dashboard for those already in (Carter, 10 November 2026),
      // through the same sign-in the /ambassador page links to.
      { label: "Ambassador sign-in", href: "/login?next=%2Fambassador%2Fdashboard" },
      { label: "For brands", href: "/partners" },
      { label: "FAQ", href: "/faq" },
      { label: "Contact", href: "/contact" },
      // Same href as the nav's account entry, so there is one way in and it
      // behaves identically from either end of the page.
      { label: ACCOUNT_LINK.label, href: ACCOUNT_LINK.href },
    ],
  },
  {
    // Titles come from the register in lib/legal.ts so a renamed document
    // renames itself here. The cancellation link is deliberately a fragment
    // into the Terms rather than its own page — see app/(site)/cancellation.
    heading: "Legal",
    links: [
      ...LEGAL_DOCUMENTS.map((doc) => ({
        label: doc.shortTitle,
        href: `/${doc.slug}`,
      })),
      { label: "Cancellation & refunds", href: "/terms#cancellation" },
      // The opt-out from ad sharing (the Meta Pixel), findable from every
      // page, as California expects of a site that shares for advertising.
      { label: "Your privacy choices", href: "/privacy#ad-choices" },
    ],
  },
  {
    heading: "Elsewhere",
    links: [
      { label: "Instagram", href: CONTACT.instagram, external: true },
      { label: CONTACT.email, href: `mailto:${CONTACT.email}`, external: true },
    ],
  },
];

export default function Footer({
  columns = COLUMNS,
  /** Replace the default CTA block — e.g. drop a live waitlist form in. */
  signup,
}: {
  columns?: Column[];
  signup?: React.ReactNode;
}) {
  const year = new Date().getFullYear();

  return (
    <footer className="scheme-espresso scheme-paint">
      <div className="shell">
        <SectionDivider variant="perforation" />

        {/* The links sit beside the name from lg, not md, and take two thirds
            of the row. Beside it at md, three columns came to 116px at 768,
            and bookings@outrider.travel, one 170px word that cannot wrap, ran
            off the side of a tablet (10 December 2026). Stacked until lg they
            have the full width; at 1024 a third of a 1:2 row is 177px. */}
        <div className="grid gap-12 py-16 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="flex flex-col gap-6">
            <Logo variant="lockup" className="w-36" />
            {/* The name, defined. It's the whole brief in one line, and it
                earns its place here rather than in a tagline slot. */}
            <p className="max-w-measure-tight font-body text-body-s leading-[1.75] text-[--text-secondary]">
              <span className="font-display uppercase tracking-label text-[--text]">
                Outrider
              </span>{" "}
              <span className="italic">noun.</span> One who rides ahead. Scouts the
              route, clears the way and has everything ready before the group
              arrives.
            </p>

            <div className="pt-2">
              {/* Until bookings open, the thing worth asking for at the end of
                  a page is an address. Contact is still one link away in the
                  column beside this. */}
              {signup ??
                (BOOKINGS_OPEN ? (
                  <Button href="/contact" variant="secondary" size="sm">
                    Get in touch
                  </Button>
                ) : (
                  <FooterSignup />
                ))}
            </div>
          </div>

          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3"
          >
            {columns.map((column) => (
              <div key={column.heading} className="flex flex-col gap-4">
                <h2 className="t-micro text-[--text-muted]">{column.heading}</h2>
                <ul className="flex list-none flex-col gap-3 p-0">
                  {column.links.map((link) => {
                    const style =
                      // py/-my grows the tap target past the 24px floor without shifting
                      // anything: WCAG 2.2 SC 2.5.8, and these are thumb targets.
                      "font-body text-body-s text-[--text-secondary] no-underline transition-colors duration-fast hover:text-[--text] break-words inline-block py-1.5 -my-1.5";
                    return (
                      <li key={link.href}>
                        {link.external ? (
                          // mailto: and off-site URLs must not go through the
                          // client router.
                          <a
                            href={link.href}
                            className={style}
                            {...(link.href.startsWith("http")
                              ? { target: "_blank", rel: "noreferrer noopener" }
                              : {})}
                          >
                            {link.label}
                          </a>
                        ) : (
                          <Link href={link.href} className={style}>
                            {link.label}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-[--rule] py-7">
          <p className="stamp-type text-[--text-muted]">
            © {year} {LEGAL_NAME}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
