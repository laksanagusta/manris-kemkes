export function getRiskReturnLink(
  raw: string | null,
): { href: string; label: string } | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;

  try {
    const url = new URL(raw, "http://manris.local");
    if (url.origin !== "http://manris.local") return null;

    const label =
      url.pathname === "/compliance/monitoring"
        ? "Kembali ke pemantauan"
        : url.pathname === "/risk/register"
          ? "Kembali ke risiko"
          : /^\/risk\/working-papers\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
                url.pathname,
              )
            ? "Kembali ke KK Pemantauan dan Reviu"
            : null;

    return label ? { href: url.pathname + url.search, label } : null;
  } catch {
    return null;
  }
}
