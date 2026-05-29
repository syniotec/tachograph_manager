interface NamedDriver {
  firstName: string | null;
  lastName: string | null;
}
interface NamedVehicle {
  registration: string | null;
  vuSerial: string | null;
}

// Display name for a driver, falling back through name → "Unbekannt".
export function driverLabel(d: NamedDriver | null): string {
  if (!d) return "—";
  const name = [d.firstName, d.lastName].filter(Boolean).join(" ");
  return name || "Unbekannt";
}

// Vehicle registration, falling back to the VU serial, then a dash.
export function vehicleLabel(v: NamedVehicle | null): string {
  if (!v) return "—";
  return v.registration || v.vuSerial || "—";
}
