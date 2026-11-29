"use client";

import { RiskRevisionReasonCard } from "../domain/risk-revision-reason-card";
import { useState } from "react";
import { RiskCreationContext, RiskFinalizationReview } from "../domain/risk-creation-guidance";
import { RiskOwnerField } from "@/components/risk/risk-owner-field";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/ui/field";
import { riskSourceOptions } from "@/lib/risk-source";
import type { UserPickerOption } from "@/lib/risk-register-user-picker";
import { PopoverSelectField } from "../fields/popover-select-field";
import { DetailSidePanel } from "../layout/detail-side-panel";
import { FormFieldPair } from "../layout/form-container";
import { riskCategoryLabels } from "@/lib/risk";

const ownerOptions = [
  { id: "sample-owner-1", name: "Nadia Pratama" },
  { id: "sample-owner-2", name: "Raka Wijaya" },
];
const categoryOptions = Object.entries(riskCategoryLabels).map(([value, label]) => ({ value, label }));

export function RiskCreationGuidanceExample() {
  const [reason, setReason] = useState("");
  const [owner, setOwner] = useState<UserPickerOption | null>(ownerOptions[0]);
  const [category, setCategory] = useState("kebijakan");
  const [source, setSource] = useState("internal");
  return <div className="space-y-5">
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <div className="min-w-0 space-y-4">
        <FormFieldPair>
          <RiskOwnerField
            hasOrganization
            value={owner}
            onSelect={setOwner}
            onClear={() => setOwner(null)}
            loadOptions={async ({ q, page, limit }) => {
              const options = ownerOptions.filter(({ name }) => name.toLowerCase().includes(q.toLowerCase()));
              return { options, total: options.length, page, limit };
            }}
          />
          <Field>
            <Label htmlFor="catalog-risk-category" className="leading-5">Kategori Risiko</Label>
            <PopoverSelectField
              id="catalog-risk-category"
              value={category}
              onValueChange={setCategory}
              options={categoryOptions}
              placeholder="Pilih kategori risiko"
            />
          </Field>
        </FormFieldPair>
        <Field>
          <Label htmlFor="catalog-risk-source">Sumber Risiko</Label>
          <PopoverSelectField id="catalog-risk-source" value={source} onValueChange={setSource} options={riskSourceOptions} placeholder="Pilih sumber risiko" />
        </Field>
        <RiskFinalizationReview score={14.6} target={5.6} level="Tinggi" mitigationCount={2} />
        <RiskRevisionReasonCard id="catalog-revision-reason" label="Alasan revisi" value={reason} onChange={setReason} required />
      </div>
      <aside className="min-w-0 space-y-6">
        <DetailSidePanel unframed>
          <h3 className="text-sm font-medium text-secondary-foreground">Properti</h3>
          <p className="mt-2 text-sm">Draf risiko</p>
        </DetailSidePanel>
        <RiskCreationContext saveMessage="Tersimpan pukul 10.30 WIB" />
      </aside>
    </div>
  </div>;
}
