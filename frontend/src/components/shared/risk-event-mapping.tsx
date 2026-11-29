"use client";

import { useRef, useState, type ReactNode } from "react";

import {
  ActionButton, AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, Card, CardContent, CardHeader, CardTitle,
  ConfirmationConsequences, InsetList, InsetListItem,
} from "@/components/shared/design-system";
import { Lock, Search } from "@/components/shared/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { getStatusBadgeClassName } from "@/lib/badge-variant";
import { createDisplayDateFormatter } from "@/lib/display-date";
import type { RiskEvent, RiskEventRiskLink } from "@/types/risk-event";
import { RiskEventSourceCard } from "./risk-event-source-card";

const dateFormatter = createDisplayDateFormatter("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const severityLabels = { low: "Rendah", medium: "Sedang", high: "Tinggi", extreme: "Ekstrem" };
const impactLabels: Record<string, string> = {
  operational: "Operasional", service: "Layanan", financial: "Keuangan", health_safety: "Kesehatan/keselamatan",
  reputation: "Reputasi", compliance: "Kepatuhan", other: "Lainnya",
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium wrap-anywhere">{children}</dd>
    </div>
  );
}

function RiskLinks({ risks, label }: { risks: RiskEventRiskLink[]; label: string }) {
  return (
    <InsetList aria-label={label}>
      {risks.map((risk) => (
        <InsetListItem key={risk.id}>
          <p className="font-mono text-xs text-tertiary-foreground">{risk.code || "Tanpa kode"}</p>
          <p className="mt-1 text-xs text-secondary-foreground wrap-anywhere">{risk.title}</p>
        </InsetListItem>
      ))}
    </InsetList>
  );
}

type RiskEventMappingProps = {
  event: RiskEvent;
  candidates?: RiskEventRiskLink[];
  loading?: boolean;
  candidatesError?: string;
  onReloadCandidates?: () => void;
  onLink?: (ids: string[]) => Promise<void>;
};

export function RiskEventMapping({
  event, candidates = [], loading, candidatesError, onReloadCandidates, onLink,
}: RiskEventMappingProps) {
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLButtonElement>(null);
  const linkHeadingRef = useRef<HTMLHeadingElement>(null);
  const restoreToSearch = useRef(false);

  const linkedIds = new Set(event.linkedRisks.map(({ id }) => id));
  const eligible = candidates.filter(({ id }) => !linkedIds.has(id));
  const selected = eligible.filter(({ id }) => selectedIds.includes(id));
  const normalized = query.trim().toLowerCase();
  const matches = eligible.filter((risk) => `${risk.code} ${risk.title}`.toLowerCase().includes(normalized));
  const visible = matches.slice(0, 12);
  const occurredAt = new Date(event.occurredAt);
  const occurredLabel = Number.isNaN(occurredAt.getTime()) ? "—" : dateFormatter.format(occurredAt);
  const impacts = event.impactTypes.map((impact) =>
    impact === "other" && event.otherImpactType ? event.otherImpactType : impactLabels[impact] ?? impact
  ).join(", ");
  const severityVariant = event.severity === "high" || event.severity === "extreme" ? "destructive" : "default";

  async function saveLinks() {
    if (!onLink || !selected.length || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await onLink(selected.map(({ id }) => id));
      setSelectedIds([]);
      setQuery("");
      restoreToSearch.current = true;
      setConfirmOpen(false);
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : "Risiko gagal ditautkan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(17rem,0.8fr)_minmax(0,1.5fr)]">
      <div className="grid min-w-0 gap-4">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-sm">Kejadian</CardTitle>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Lock aria-hidden="true" className="size-3.5" /> Catatan terkunci
            </span>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="whitespace-pre-wrap text-sm leading-relaxed wrap-anywhere">{event.description}</p>
            <dl className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              <Fact label="Tanggal kejadian">
                {occurredLabel === "—" ? occurredLabel : <time dateTime={event.occurredAt} data-date-time="">{occurredLabel}</time>}
              </Fact>
              <Fact label="Tingkat kejadian">
                <Badge variant={severityVariant} className={getStatusBadgeClassName(event.severity)}>{severityLabels[event.severity]}</Badge>
              </Fact>
              <Fact label="Dicatat oleh">{event.createdByName || "—"}</Fact>
              <Fact label="Jenis dampak">{impacts || "—"}</Fact>
              {event.organizationName && <Fact label="Unit">{event.organizationName}</Fact>}
              {event.financialLossKnown !== undefined && (
                <Fact label="Kerugian keuangan">
                  {event.financialLossKnown && event.financialLoss !== undefined ? rupiah.format(event.financialLoss) : "Belum diketahui"}
                </Fact>
              )}
            </dl>
          </CardContent>
        </Card>
        <RiskEventSourceCard name={event.sourceDocumentName} sources={event.sourceRefs} />
      </div>

      <Card className="min-w-0">
        <CardHeader><CardTitle className="text-sm">Pemetaan risiko</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <section aria-label="Risiko terkait" className="space-y-2">
            <h3 className="text-xs font-medium text-muted-foreground">Risiko terkait <span className="ms-0.5 tabular-nums">({event.linkedRisks.length})</span></h3>
            {event.linkedRisks.length > 0 ? <RiskLinks risks={event.linkedRisks} label="Daftar risiko terkait" /> :
              <p className="rounded-lg bg-card-subtle-surface px-3 py-2 text-sm text-muted-foreground">Belum ada risiko yang ditautkan.</p>}
          </section>
          {onLink && (
            <section aria-label="Tautkan risiko" className="space-y-3 border-t border-border pt-4">
              <h3 ref={linkHeadingRef} tabIndex={-1} className="text-sm font-medium">Tautkan risiko</h3>
              {loading ? (
                <p role="status" className="text-sm text-muted-foreground">Memuat pilihan risiko…</p>
              ) : candidatesError ? (
                <Alert variant="destructive">
                  <AlertDescription>{candidatesError}</AlertDescription>
                  {onReloadCandidates && <ActionButton size="sm" className="mt-2 w-fit" onClick={onReloadCandidates}>Coba lagi</ActionButton>}
                </Alert>
              ) : eligible.length ? (
                <form className="space-y-3" onSubmit={(event) => {
                  event.preventDefault();
                  if (!selected.length) return;
                  restoreToSearch.current = false;
                  setSaveError("");
                  setConfirmOpen(true);
                }}>
                  <InputGroup>
                    <InputGroupAddon><Search aria-hidden="true" /></InputGroupAddon>
                    <InputGroupInput ref={searchRef} aria-label="Cari kode atau nama risiko" placeholder="Cari kode atau nama risiko" value={query} onChange={(event) => setQuery(event.target.value)} />
                  </InputGroup>
                  <fieldset className="max-h-64 space-y-1 overflow-y-auto">
                    <legend className="sr-only">Risiko yang dapat ditautkan</legend>
                    {visible.map((risk) => (
                      <label key={risk.id} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md px-2.5 py-2 hover:bg-muted/60">
                        <Checkbox
                          className="mt-1"
                          checked={selectedIds.includes(risk.id)}
                          onCheckedChange={(checked) => setSelectedIds((ids) => checked === true ? [...ids, risk.id] : ids.filter((id) => id !== risk.id))}
                        />
                        <span className="min-w-0">
                          <span className="block font-mono text-xs text-muted-foreground">{risk.code || "Tanpa kode"}</span>
                          <span className="block text-sm wrap-anywhere">{risk.title}</span>
                        </span>
                      </label>
                    ))}
                    {visible.length === 0 && <p className="py-2 text-sm text-muted-foreground">Tidak ada risiko yang cocok.</p>}
                  </fieldset>
                  {matches.length > visible.length && (
                    <p className="text-xs text-muted-foreground">Menampilkan {visible.length} dari {matches.length} risiko. Gunakan pencarian untuk mempersempit hasil.</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span role="status" className="text-sm text-muted-foreground">{selected.length} dipilih</span>
                    <Button ref={reviewRef} type="submit" disabled={selected.length === 0}>Periksa pilihan</Button>
                  </div>
                </form>
              ) : <p className="text-sm text-muted-foreground">Tidak ada risiko lain dari unit ini yang dapat ditautkan.</p>}
            </section>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirmOpen} onOpenChange={(open) => { if (!saving) setConfirmOpen(open); }}>
        <AlertDialogContent onCloseAutoFocus={(event) => {
          const target = (restoreToSearch.current ? searchRef.current : reviewRef.current) ?? linkHeadingRef.current;
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Tautkan risiko secara permanen?</AlertDialogTitle>
            <AlertDialogDescription>Periksa risiko yang akan ditautkan ke kejadian ini.</AlertDialogDescription>
          </AlertDialogHeader>
          <ConfirmationConsequences>Hubungan risiko yang disimpan bersifat permanen.</ConfirmationConsequences>
          <div className="max-h-56 overflow-y-auto"><RiskLinks risks={selected} label="Risiko terpilih" /></div>
          {saveError && <Alert variant="destructive"><AlertDescription>{saveError}</AlertDescription></Alert>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Kembali</AlertDialogCancel>
            <AlertDialogAction disabled={saving || selected.length === 0} aria-busy={saving} onClick={(event) => {
              event.preventDefault();
              void saveLinks();
            }}>
              {saving ? "Menautkan…" : "Tautkan risiko"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
