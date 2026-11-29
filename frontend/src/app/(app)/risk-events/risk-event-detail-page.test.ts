import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(new URL("./[id]/page.tsx", import.meta.url), "utf8");
const mapping = readFileSync(new URL("../../../components/shared/risk-event-mapping.tsx", import.meta.url), "utf8");

test("risk event detail uses the production mapping layout and filters candidates by organization", () => {
  assert.match(page, /<RiskEventMapping/);
  assert.match(page, /canWriteInOrg\(user, organizationId\)/);
  assert.match(page, /risk\.organizationId === organizationId/);
});

test("risk event linked risks retain the shared inset surface and compact titles", () => {
  assert.match(mapping, /<InsetList aria-label=\{label\}>/);
  assert.match(mapping, /<InsetListItem key=\{risk\.id\}>/);
  assert.match(mapping, /className="mt-1 text-xs text-secondary-foreground wrap-anywhere">\{risk\.title\}/);
});

test("mapping keeps risk selection inline and reviews the exact list before linking", () => {
  assert.match(mapping, /aria-label="Cari kode atau nama risiko"/);
  assert.match(mapping, /<RiskLinks risks=\{selected\} label="Risiko terpilih"/);
  assert.match(mapping, /await onLink\(selected\.map\(\(\{ id \}\) => id\)\)/);
});
