"use client";

import { Download } from "@/components/shared/icons";
import { ActionButton } from "./action-button";

export function RiskExportButton({ loading = false, disabled = false, showIcon = true, selectedCount = 0, variant = "outline", size = "default", onClick }: {
  loading?: boolean;
  disabled?: boolean;
  showIcon?: boolean;
  selectedCount?: number;
  variant?: "default" | "outline";
  size?: "default" | "sm";
  onClick: () => void;
}) {
  return (
    <ActionButton
      type="button"
      variant={variant}
      size={size}
      icon={showIcon ? <Download className="size-3.5" /> : undefined}
      loading={loading}
      disabled={loading || disabled}
      onClick={onClick}
      title={selectedCount ? "Ekspor risiko terpilih ke Excel" : "Ekspor semua risiko sesuai filter aktif ke Excel"}
    >
      {loading ? "Menyiapkan Excel..." : selectedCount ? `Ekspor Excel (${selectedCount})` : "Ekspor Excel"}
    </ActionButton>
  );
}
