/* Shared shell for the SAM UI mocks. Renders the icon rail + top header into
   placeholder nodes so each mock file stays focused on its own content.
   Pair with the inline tailwind config in each mock's <head>. */

const SAM_NAV = [
  ["layout-dashboard", "dashboard", "Dashboard"],
  ["calendar-clock", "deadlines", "Fristen"],
  ["upload", "upload", "Upload"],
  ["gauge", "sessions", "Geschwindigkeit & Aktivität"],
  ["triangle-alert", "violations", "Verstöße"],
  ["users", "drivers", "Fahrer"],
  ["truck", "vehicles", "Fahrzeuge"],
];

function samRail(active) {
  const items = SAM_NAV.map(([icon, key, label]) => {
    const on = key === active;
    const cls = on
      ? "bg-brand text-white"
      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-white";
    return `<a href="${key}.html" title="${label}" aria-label="${label}"
      class="grid size-10 cursor-pointer place-items-center rounded-lg transition-colors ${cls}">
      <i data-lucide="${icon}" class="size-5"></i></a>`;
  }).join("");

  return `<nav aria-label="Hauptnavigation"
    class="flex h-full w-16 shrink-0 flex-col items-center gap-1 bg-sidebar py-3">
    <a href="index.html" aria-label="SAM"
      class="mb-2 grid size-9 cursor-pointer place-items-center rounded-lg bg-brand text-sm font-bold text-white">S</a>
    ${items}
    <div class="mt-auto flex flex-col items-center gap-1">
      <span class="grid size-9 place-items-center rounded-lg text-2xs font-semibold tracking-wide text-sidebar-foreground">DE</span>
      <a href="#" title="Einstellungen" aria-label="Einstellungen"
        class="grid size-10 cursor-pointer place-items-center rounded-lg text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-white">
        <i data-lucide="settings" class="size-5"></i></a>
    </div>
  </nav>`;
}

function samHeader(title, crumbs) {
  const cr = crumbs && crumbs.length
    ? `<nav aria-label="Breadcrumb" class="flex items-center gap-1.5 overflow-hidden text-xs">${
        crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          const span = `<span class="${last ? "truncate font-medium text-foreground" : "shrink-0 text-muted-foreground"}">${c}</span>`;
          return span + (last ? "" : `<i data-lucide="chevron-right" class="size-3 shrink-0 text-muted-foreground"></i>`);
        }).join("")
      }</nav>`
    : "";

  return `<header class="relative flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-white px-4">
    <div class="flex min-w-0 flex-col gap-0.5">${cr}
      <h1 class="truncate text-base font-semibold text-foreground">${title}</h1>
    </div>
    <span aria-hidden="true"
      class="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 text-lg font-bold tracking-tight text-black/[0.05] sm:block">SAM</span>
    <div class="flex shrink-0 items-center gap-2">
      <button class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-brand px-3 text-[0.8rem] font-medium text-white transition-colors hover:bg-brand/90">
        <i data-lucide="plus" class="size-4"></i><span class="hidden sm:inline">Erstellen</span></button>
      <button title="Benachrichtigungen" aria-label="Benachrichtigungen"
        class="hidden size-8 cursor-pointer place-items-center rounded-lg text-foreground transition-colors hover:bg-muted sm:grid">
        <i data-lucide="bell" class="size-[18px]"></i></button>
      <button title="Menü" aria-label="Menü"
        class="grid size-8 cursor-pointer place-items-center rounded-lg text-foreground transition-colors hover:bg-muted">
        <i data-lucide="layout-grid" class="size-[18px]"></i></button>
      <button aria-label="Konto"
        class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-ink text-2xs font-semibold text-white">M.M.</button>
    </div>
  </header>`;
}

function samMountShell() {
  document.querySelectorAll("[data-sam-rail]").forEach((el) => {
    el.outerHTML = samRail(el.getAttribute("data-sam-active"));
  });
  document.querySelectorAll("[data-sam-header]").forEach((el) => {
    const crumbs = (el.getAttribute("data-crumb") || "").split("|").filter(Boolean);
    el.outerHTML = samHeader(el.getAttribute("data-title"), crumbs);
  });
  if (window.lucide) window.lucide.createIcons();
}

document.addEventListener("DOMContentLoaded", samMountShell);
