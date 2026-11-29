"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  AccentButton, CollectionDialogCancel, ConfirmationConsequences, DestructiveButton,
} from "@/components/shared/design-system";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { archiveSelectedRisks, deleteRiskDrafts, type RiskRegisterListItem } from "@/lib/api/risk-register";

export type RiskLifecycleSelection = {
  kind: "archive" | "delete";
  risks: RiskRegisterListItem[];
};

export function RiskLifecycleDialog({
  selection, token, onClose, onCommitted,
}: {
  selection: RiskLifecycleSelection;
  token: string;
  onClose: () => void;
  onCommitted: (message: string) => void;
}) {
  const { kind, risks } = selection;
  const isArchive = kind === "archive";
  const isSingle = risks.length === 1;
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    const ids = risks.map(({ id }) => id);
    let message: string;
    try {
      if (isArchive) {
        const { archived } = await archiveSelectedRisks(token, ids, reason.trim());
        message = `${archived} risiko berhasil diarsipkan.`;
      } else {
        const { deleted } = await deleteRiskDrafts(token, ids);
        message = `${deleted} draf risiko berhasil dihapus.`;
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tindakan gagal. Coba lagi.");
      return;
    } finally {
      submitting.current = false;
      setPending(false);
    }
    onCommitted(message);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting.current) onClose(); }}>
      <DialogContent className="register-motion-dialog" data-dialog-layout="compact-confirmation" showCloseButton={!pending && !isArchive}>
        <DialogHeader>
          <DialogTitle>
            {isArchive
              ? (isSingle ? "Arsipkan Risiko?" : `Arsipkan ${risks.length} risiko?`)
              : (isSingle ? "Hapus Draft Risiko?" : `Hapus ${risks.length} draf risiko?`)}
          </DialogTitle>
          <DialogDescription>
            {isArchive ? "Periksa risiko dan isi alasan pengarsipan." : "Periksa draf risiko yang akan dihapus."}
          </DialogDescription>
        </DialogHeader>
        <ConfirmationConsequences variant="plain" className="text-muted-foreground">
          {isArchive
            ? "Risiko akan dipindahkan ke arsip. Gunakan tindakan Pulihkan untuk mengembalikannya ke daftar aktif."
            : "Draf risiko beserta isinya akan dihapus permanen dan tidak dapat dipulihkan."}
        </ConfirmationConsequences>
        <form onSubmit={submit} className="min-w-0 space-y-3">
          <ul aria-label="Risiko yang dipilih" className="max-h-[min(14rem,25dvh)] space-y-2 overflow-y-auto text-sm">
            {risks.map((risk) => (
              <li key={risk.id} className="space-y-0.5 wrap-anywhere">
                <p className="font-medium">{risk.title || "Tanpa judul"}</p>
                <p className="text-xs text-muted-foreground">{risk.code || risk.id}</p>
              </li>
            ))}
          </ul>
          {isArchive && (
            <div className="space-y-2 pt-1">
              <Label htmlFor="register-archive-reason">Alasan utama arsip</Label>
              <Input
                id="register-archive-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Masukkan alasan pengarsipan"
                disabled={pending}
                required
              />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <CollectionDialogCancel type="button" disabled={pending} onClick={onClose}>Batal</CollectionDialogCancel>
            {isArchive ? (
              <AccentButton type="submit" disabled={pending || !reason.trim()} aria-busy={pending}>
                {pending ? "Mengarsipkan…" : "Arsipkan"}
              </AccentButton>
            ) : (
              <DestructiveButton type="submit" disabled={pending} aria-busy={pending}>
                {pending ? "Menghapus…" : isSingle ? "Hapus" : "Hapus draf"}
              </DestructiveButton>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
