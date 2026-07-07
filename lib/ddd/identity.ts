import { TachoIdentity } from "./types";

const CARD_RE = /[A-Z]{2}[0-9]{14}/g;
const VU_RE = /D[UW][0-9]{14}/g;
// Workshop (W) / company (C) card recorded on the VU — distinct from the DU
// unit serial and the DF driver card. Same 16-char card-number shape.
const WORKSHOP_CARD_RE = /D[WC][0-9]{14}/g;
// VIN charset excludes I, O, Q per ISO 3779.
const VIN_RE = /[A-HJ-NPR-Z0-9]{17}/g;
const REG_MARKER = "VER ";

// TimeReal is 4 big-endian seconds since the Unix epoch. Bound decoded card
// dates to a sane window so a misaligned read yields null rather than a bogus year.
const TIMEREAL_MIN = Math.floor(Date.UTC(2000, 0, 1) / 1000);
const TIMEREAL_MAX = Math.floor(Date.UTC(2050, 0, 1) / 1000);

interface PrintableRun {
  text: string;
  end: number; // index of the first non-printable byte after the run
}

function isPrintable(c: number): boolean {
  return c >= 0x20 && c <= 0x7e;
}

function readPrintable(buf: Buffer, start: number): PrintableRun {
  let text = "";
  let k = start;
  for (; k < buf.length && isPrintable(buf[k]); k++) {
    text += String.fromCharCode(buf[k]);
  }
  return { text, end: k };
}

function matchAll(text: string, re: RegExp): string[] {
  return text.match(re) ?? [];
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

// Identity strings recur many times across the header/footer records; genuine
// values dominate, while payload bytes that coincidentally match a pattern
// appear once. Picking the most frequent value drops that noise.
function mostFrequent(values: string[]): string | null {
  if (values.length === 0) return null;
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = values[0];
  let bestCount = 0;
  for (const v of values) {
    const c = counts.get(v) ?? 0;
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

function extractRegistration(text: string): string | null {
  const idx = text.indexOf(REG_MARKER);
  if (idx < 0) return null;
  let out = "";
  for (let k = idx + REG_MARKER.length; k < text.length; k++) {
    const c = text.charCodeAt(k);
    if (!isPrintable(c)) break;
    out += text[k];
  }
  out = out.trim();
  return out || null;
}

// The card-holder name is a fixed-width, space-padded field that sits
// immediately before the first driver-card record, which is tagged \x01\x0D.
function extractDriverName(
  buf: Buffer,
  text: string,
  cardNumber: string | null,
): string | null {
  if (!cardNumber) return null;
  const marker = "\x01\x0d" + cardNumber;
  const p = text.indexOf(marker);
  if (p < 0) return null;

  let delimiter = -1;
  for (let k = p - 1; k >= 0 && k >= p - 64; k--) {
    if (buf[k] === 0x01) {
      delimiter = k;
      break;
    }
  }
  if (delimiter < 0) return null;

  let name = "";
  for (let k = delimiter + 1; k < p; k++) {
    name += isPrintable(buf[k]) ? String.fromCharCode(buf[k]) : " ";
  }
  name = name.replace(/\s+/g, " ").trim();
  return name || null;
}

// The driver-card expiry is the 4-byte TimeReal inside the card record, sitting
// immediately after the 16-char card number and its 1-byte generation index. We
// anchor on the same \x01\x0D<cardNumber> marker the name extractor uses; its
// first occurrence is the genuine insertion/withdrawal record (later matches are
// activity references without this layout). Returns null if out of range.
function extractCardExpiry(
  buf: Buffer,
  text: string,
  cardNumber: string | null,
): Date | null {
  if (!cardNumber) return null;
  const marker = "\x01\x0d" + cardNumber;
  const p = text.indexOf(marker);
  if (p < 0) return null;
  const off = p + 2 + cardNumber.length + 1; // \x01\x0D + number + generation byte
  if (off + 4 > buf.length) return null;
  const secs = buf.readUInt32BE(off);
  if (secs < TIMEREAL_MIN || secs > TIMEREAL_MAX) return null;
  return new Date(secs * 1000);
}

// Company is the first \x01<name>\x01<address> pair where both sides are
// printable. This skips the VIN and registration runs, whose following byte
// is not \x01 or whose "address" side is binary.
function extractCompany(buf: Buffer): {
  companyName: string | null;
  companyAddress: string | null;
} {
  const limit = Math.min(buf.length, 8000);
  for (let i = 0; i < limit; i++) {
    if (buf[i] !== 0x01) continue;
    const name = readPrintable(buf, i + 1);
    const nameText = name.text.trim();
    if (nameText.length < 8 || !/[A-Za-z]/.test(nameText)) continue;
    if (buf[name.end] !== 0x01) continue;
    const addr = readPrintable(buf, name.end + 1);
    const addrText = addr.text.trim();
    if (addrText.length < 6 || !/[A-Za-z]/.test(addrText)) continue;
    return { companyName: nameText, companyAddress: addrText };
  }
  return { companyName: null, companyAddress: null };
}

// Vehicle manufacturer is digit-free brand text (e.g. "MAN Truck & Bus SE")
// in the footer. It repeats once per vehicle record, so the most frequent such
// run wins — this distinguishes the vehicle OEM from the single-occurrence VU
// device maker ("Continental Automotive Technologies") and the company name.
function extractManufacturer(
  buf: Buffer,
  footerStart: number,
  exclude: string | null,
): string | null {
  const counts = new Map<string, number>();
  let i = Math.max(0, footerStart);
  while (i < buf.length) {
    const run = readPrintable(buf, i);
    if (run.text.length >= 6) {
      const t = run.text.trim();
      const isBrand =
        /[A-Za-z]/.test(t) && /\s/.test(t) && !/[0-9]/.test(t) && t !== exclude;
      if (isBrand) counts.set(t, (counts.get(t) ?? 0) + 1);
      i = run.end + 1;
    } else {
      i++;
    }
  }

  let best: string | null = null;
  let bestCount = 0;
  for (const [t, c] of counts) {
    if (c > bestCount || (c === bestCount && best !== null && t.length > best.length)) {
      best = t;
      bestCount = c;
    }
  }
  return best;
}

export function extractIdentity(buf: Buffer, footerStart = 0): TachoIdentity {
  const text = buf.toString("latin1");

  const vuSerials = unique(matchAll(text, VU_RE));
  const cardNumber = mostFrequent(
    matchAll(text, CARD_RE).filter((m) => !/^D[UW]/.test(m)),
  );
  const vin = mostFrequent(
    matchAll(text, VIN_RE).filter((m) => /[A-Z]/.test(m) && /[0-9]/.test(m)),
  );
  const registration = extractRegistration(text);
  const driverName = extractDriverName(buf, text, cardNumber);
  const cardExpiryDate = extractCardExpiry(buf, text, cardNumber);
  const workshopCardNumber = mostFrequent(matchAll(text, WORKSHOP_CARD_RE));
  const { companyName, companyAddress } = extractCompany(buf);
  const manufacturer = extractManufacturer(buf, footerStart, companyName);

  return {
    cardNumber,
    cardExpiryDate,
    vuSerials,
    workshopCardNumber,
    vin,
    registration,
    driverName,
    companyName,
    companyAddress,
    manufacturer,
  };
}
