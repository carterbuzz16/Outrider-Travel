import type { Metadata } from "next";
import Link from "next/link";
import CopyLinkButton from "@/components/CopyLinkButton";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatAmount } from "@/lib/balance";
import { loadAmbassadors, loadSpringBreakTravelers, springBreakViewFor } from "@/lib/ambassadors";
import { SPRING_BREAK_2027 } from "@/lib/ambassador-program";
import { shareLinkPath } from "@/lib/referral-cookie";
import { getAppUrl } from "@/lib/site-url";
import { EmptyState, PageHeader, Table, TableScroll, Td, Th } from "@/app/admin/admin-ui";

export const metadata: Metadata = {
  title: "Spring break ambassadors",
  robots: { index: false, follow: false },
};

// Per request: the counts move with every payment.
export const dynamic = "force-dynamic";

/*
 * Spring break, ambassador by ambassador (Carter, 2 December 2026: "a simple
 * list for me"). Every ambassador with a code is on it, the code-only ones
 * included, since their links and codes credit like anyone's. The counts are the
 * dashboard's own (lib/ambassador-rules.ts, buildSpringBreakView): booked is a
 * friend with a deposit in or paid in full, paid is paid in full, and neither
 * counts the ambassador's own booking, a cancelled one or test data. "Own
 * booking" is a live spring break booking on their account or their email.
 */
export default async function SpringBreakAmbassadorsPage() {
  await requireAdmin();
  const admin = createAdminClient();
  const [ambassadors, travelers] = await Promise.all([loadAmbassadors(admin), loadSpringBreakTravelers(admin)]);
  const site = getAppUrl().replace(/^https?:\/\//, "");

  const rows = (ambassadors ?? [])
    .filter((a) => a.status !== "dropped")
    .map((a) => ({ a, view: springBreakViewFor(a, travelers) }))
    .sort((x, y) => y.view.paid - x.view.paid || y.view.booked - x.view.booked || x.a.name.localeCompare(y.a.name));
  const booked = rows.reduce((n, r) => n + r.view.booked, 0);
  const paid = rows.reduce((n, r) => n + r.view.paid, 0);
  const own = rows.filter((r) => r.view.own.booked).length;

  return (
    <main className="shell pb-16">
      <PageHeader
        eyebrow="Back office"
        title="Spring break ambassadors"
        lede={`Friends booked on the two spring break weeks with each ambassador's link or code. ${formatAmount(SPRING_BREAK_2027.perFriendCredit)} off the ambassador's own trip for every friend paid in full, and their trip is free at ${SPRING_BREAK_2027.goal}. Their own booking never counts as a friend. ${booked} friends booked, ${paid} paid, ${own} ambassadors booked themselves.`}
        back={{ href: "/admin/ambassadors", label: "Ambassadors" }}
      />

      <div className="mt-8">
        {ambassadors === null ? (
          <EmptyState title="Ambassadors didn't load">Reload in a minute. The server log has the reason.</EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState title="No ambassadors yet">Add them on the Ambassadors page.</EmptyState>
        ) : (
          <TableScroll label="Spring break ambassadors">
            <Table>
              <thead>
                <tr>
                  <Th>Ambassador</Th>
                  <Th>School</Th>
                  <Th>Share link</Th>
                  <Th align="right">Friends booked</Th>
                  <Th align="right">Friends paid</Th>
                  <Th>Own booking</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ a, view }) => (
                  <tr key={a.code}>
                    <Td>
                      <Link href={`/admin/ambassadors/${encodeURIComponent(a.code)}`} className="text-[--text] underline underline-offset-4">
                        {a.name}
                      </Link>
                    </Td>
                    <Td>{a.school ?? "None"}</Td>
                    <Td>
                      <span className="block whitespace-nowrap">
                        {site}
                        {shareLinkPath(a.code)}
                      </span>
                      <CopyLinkButton path={shareLinkPath(a.code)} label="Copy link" className="mt-1.5 min-h-9 px-3" />
                    </Td>
                    <Td align="right">{view.booked}</Td>
                    <Td align="right">{view.paid}</Td>
                    <Td>{view.own.booked ? `Yes, ${view.own.week} week` : "No"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableScroll>
        )}
      </div>
    </main>
  );
}
