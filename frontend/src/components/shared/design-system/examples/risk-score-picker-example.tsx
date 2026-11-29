"use client";

import { useState } from "react";
import { RiskScoreHeatmapModal, RiskScorePickerTrigger } from "@/components/shared/design-system";

export function RiskScorePickerExample() {
  const [selection, setSelection] = useState({ probability: 5, impact: 5 });
  const [open, setOpen] = useState(false);

  return (
    <>
      <RiskScorePickerTrigger
        title="Skor Risiko"
        {...selection}
        onClick={() => setOpen(true)}
      />
      <RiskScoreHeatmapModal
        title="Pilih skor risiko"
        open={open}
        onOpenChange={setOpen}
        {...selection}
        onApply={setSelection}
      />
    </>
  );
}
