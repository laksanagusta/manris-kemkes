"use client";

import { useState } from "react";

import { RiskEventMapping } from "@/components/shared/risk-event-mapping";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RiskEvent } from "@/types/risk-event";

const riskChoices = [
  { id: "example-risk-1", code: "MR-0024", title: "Keterlambatan pengiriman laporan surveilans" },
  { id: "example-risk-2", code: "MR-0043", title: "Gangguan integrasi sistem pelaporan daerah" },
];

const exampleEvent: RiskEvent = {
  id: "example-event", code: "KJ-2026-041",
  description: "Gangguan sinkronisasi menunda pengiriman laporan surveilans harian.",
  occurredAt: "2026-11-27T02:10:00Z", createdAt: "2026-11-27T05:45:00Z", updatedAt: "2026-11-27T05:45:00Z",
  organizationId: "example-unit", createdBy: "example-user", createdByName: "Tim Surveilans",
  severity: "high", impactTypes: ["operational"], linkedRisks: [],
};

export function CardPatternsExample() {
  const [sample, setSample] = useState(exampleEvent);

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Panel dashboard</CardTitle>
            <CardDescription>Ringkasan data dengan jarak antarslot bawaan.</CardDescription>
            <CardAction><Badge variant="default" className="border-transparent bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300">Aktif</Badge></CardAction>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Grafik atau ringkasan dimulai sejajar dengan judul.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Identifikasi Risiko</CardTitle>
            <CardDescription>Tentukan konteks dan dampak risiko.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="card-pattern-risk">Risiko</Label>
            <Input id="card-pattern-risk" placeholder="Masukkan risiko" />
          </CardContent>
        </Card>
      </div>
      <RiskEventMapping
        event={sample}
        candidates={riskChoices}
        onLink={async (ids) => {
          setSample((current) => ({
            ...current,
            linkedRisks: [...current.linkedRisks, ...riskChoices.filter(({ id }) => ids.includes(id))],
          }));
        }}
      />
    </div>
  );
}
