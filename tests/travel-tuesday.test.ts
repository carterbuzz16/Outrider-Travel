/*
 * Travel Tuesday, 1 December 2026: NODEPOSIT on spring break, and January's
 * balance moved to one payment on December 11.
 *
 * lib/installments.ts and lib/deposit-waiver.ts are server-only, so what they
 * hold is read from the source here rather than imported, as
 * spring-break-terms.test.ts does.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isLiveAttributionCode } from "@/lib/referral-cookie";
import { noDepositLine } from "@/lib/deposit";
import { CHECKOUT_ERRORS } from "@/lib/flash";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const installments = read("lib/installments.ts");

function chargeDates(start: string): string[] {
  const table = installments.slice(installments.indexOf("INSTALLMENT_DATES_BY_START"));
  const row = table.match(new RegExp(`"${start}": \\[([^\\]]*)\\]`));
  assert.ok(row, `no installment dates for ${start}`);
  return [...row[1].matchAll(/"(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
}

test("January's balance is one payment on December 11", () => {
  assert.deepEqual(chargeDates("2027-01-04"), ["2026-12-11"]);
});

test("the FAQ's default answer names January only, now December is closed", () => {
  assert.match(installments, /export function howTheRestIsPaid\(startDates: readonly string\[\] = \["2027-01-04"\]\)/);
});

test("spring break's balance date is untouched", () => {
  assert.deepEqual(chargeDates("2027-03-08"), ["2027-01-08"]);
  assert.deepEqual(chargeDates("2027-03-15"), ["2027-01-08"]);
});

const live = { amount: 0, percent_off: null, active: true, expires_at: null };

test("a $0 ambassador code still counts as an ambassador's credit", () => {
  assert.equal(isLiveAttributionCode(live), true);
  assert.equal(isLiveAttributionCode({ ...live, waives_deposit: false }), true);
});

test("a no-deposit code is $0 but never an ambassador's credit", () => {
  assert.equal(isLiveAttributionCode({ ...live, waives_deposit: true }), false);
});

test("the line beside the price with no deposit", () => {
  assert.equal(
    noDepositLine("NODEPOSIT", 1, 1200),
    "No deposit with NODEPOSIT. The price comes off in one payment before the trip, or pay it off in 4 with Klarna.",
  );
  assert.doesNotMatch(noDepositLine("NODEPOSIT", 1, 1200), /!|·/);
});

test("every refusal says the $100 deposit applies, and none shouts", () => {
  for (const key of ["deposit_code_expired", "deposit_code_trip", "deposit_code_used", "deposit_code_invalid"] as const) {
    assert.match(CHECKOUT_ERRORS[key], /The \$100 deposit applies\./);
    assert.doesNotMatch(CHECKOUT_ERRORS[key], /!|·/);
  }
});

test("the database refuses a waiver as a discount and logs it as its own kind", () => {
  const sql = read("prisma/migrations/20261201150000_deposit_waiver_codes/migration.sql");
  assert.match(sql, /AND NOT c\.waives_deposit/);
  assert.match(sql, /kind IN \('discount', 'attribution', 'deposit_waiver'\)/);
  assert.match(sql, /VALUES \(c\.code, p_booking, 0, 'deposit_waiver'\)/);
});
