"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { recomputeDeadlines } from "@/lib/deadlines/recompute";
import { prisma } from "@/lib/db/prisma";
import { CARD_NUMBER_RE } from "@/lib/ddd/types";

// Pilot tenant (see lib/auth/session.ts); swapped for the signed-in user's
// companyId once Supabase auth lands.
const COMPANY_ID = 1;

export interface DriverEditState {
  ok?: boolean;
  error?: string;
}

function cleanStr(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
}

// Manual edit of a driver's master data. Names and card expiry are plain field
// updates; the card number is the identity key that links download history and
// drives the deadline clocks, so correcting it cascades to the denormalized
// TachoFile.cardNumber and triggers a recompute. isStub is cleared: a human has
// now curated this record, so it's no longer an unverified auto-created stub.
export async function updateDriver(
  _prev: DriverEditState,
  formData: FormData,
): Promise<DriverEditState> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "drivers.edit.errorMissing" };

  const firstName = cleanStr(formData.get("firstName"));
  const lastName = cleanStr(formData.get("lastName"));
  const cardRaw = cleanStr(formData.get("cardNumber"));
  const cardNumber = cardRaw ? cardRaw.toUpperCase() : null;
  const expiryStr = cleanStr(formData.get("cardExpiryDate"));

  if (cardNumber && !CARD_NUMBER_RE.test(cardNumber)) {
    return { error: "drivers.edit.errorCardFormat" };
  }

  // Cards expire end-of-day; pin to 23:59:59 UTC to match the value decoded from
  // the .ddd binary card record so manual and parsed dates are consistent.
  let cardExpiryDate: Date | null = null;
  if (expiryStr) {
    cardExpiryDate = new Date(`${expiryStr}T23:59:59Z`);
    if (Number.isNaN(cardExpiryDate.getTime())) return { error: "drivers.edit.errorDateInvalid" };
  }

  // Tenant guard: never touch a driver outside this company.
  const driver = await prisma.driver.findFirst({
    where: { id, companyId: COMPANY_ID },
    select: { id: true, cardNumber: true },
  });
  if (!driver) return { error: "drivers.edit.errorNotFound" };

  const cardChanged = cardNumber !== driver.cardNumber;

  // Collision guard: another driver already holds the target card number.
  if (cardNumber && cardChanged) {
    const clash = await prisma.driver.findFirst({
      where: { companyId: COMPANY_ID, cardNumber, id: { not: id } },
      select: { id: true },
    });
    if (clash) return { error: "drivers.edit.errorCardTaken" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.driver.update({
        where: { id },
        data: { firstName, lastName, cardNumber, cardExpiryDate, isStub: false },
      });
      // Keep the denormalized download history linked when the card number is
      // corrected (both old and new present) so deadline recompute still matches.
      if (driver.cardNumber && cardNumber && cardChanged) {
        await tx.tachoFile.updateMany({
          where: { companyId: COMPANY_ID, cardNumber: driver.cardNumber },
          data: { cardNumber },
        });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "drivers.edit.errorCardTaken" };
    }
    throw e;
  }

  // A changed card number / expiry moves the driver-card clocks; recompute so the
  // deadline rows reflect the edit. Revalidate the whole shell — driver names and
  // card numbers surface across the dashboard, sessions, deadlines and lists.
  await recomputeDeadlines(COMPANY_ID);
  revalidatePath("/", "layout");
  return { ok: true };
}

export interface DriverCreateState {
  ok?: boolean;
  error?: string;
  /** Id of the freshly created driver, so the UI can navigate to its profile. */
  id?: string;
}

// Manually create a driver (the "New driver" flow), for drivers not yet seen in
// any .ddd download. Mirrors updateDriver's validation: the card number is
// format-checked and collision-guarded (it's the unique identity key), the expiry
// is pinned to end-of-day. isStub is false — a human authored this record. We
// require at least a name or a card number so the flow never creates an empty
// ghost row. A card number introduces new deadline clocks, so we recompute.
export async function createDriver(
  _prev: DriverCreateState,
  formData: FormData,
): Promise<DriverCreateState> {
  const firstName = cleanStr(formData.get("firstName"));
  const lastName = cleanStr(formData.get("lastName"));
  const cardRaw = cleanStr(formData.get("cardNumber"));
  const cardNumber = cardRaw ? cardRaw.toUpperCase() : null;
  const expiryStr = cleanStr(formData.get("cardExpiryDate"));

  if (!firstName && !lastName && !cardNumber) {
    return { error: "drivers.create.errorEmpty" };
  }

  if (cardNumber && !CARD_NUMBER_RE.test(cardNumber)) {
    return { error: "drivers.edit.errorCardFormat" };
  }

  let cardExpiryDate: Date | null = null;
  if (expiryStr) {
    cardExpiryDate = new Date(`${expiryStr}T23:59:59Z`);
    if (Number.isNaN(cardExpiryDate.getTime())) return { error: "drivers.edit.errorDateInvalid" };
  }

  // Collision guard: the card number is unique per company.
  if (cardNumber) {
    const clash = await prisma.driver.findFirst({
      where: { companyId: COMPANY_ID, cardNumber },
      select: { id: true },
    });
    if (clash) return { error: "drivers.edit.errorCardTaken" };
  }

  let created: { id: string };
  try {
    created = await prisma.driver.create({
      data: { companyId: COMPANY_ID, firstName, lastName, cardNumber, cardExpiryDate, isStub: false },
      select: { id: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "drivers.edit.errorCardTaken" };
    }
    throw e;
  }

  await recomputeDeadlines(COMPANY_ID);
  revalidatePath("/", "layout");
  return { ok: true, id: created.id };
}
