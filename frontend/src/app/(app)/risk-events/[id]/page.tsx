"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CollectionErrorState, CollectionPageHeader, PageStack } from "@/components/shared/design-system";
import { DetailLoadingSkeleton, PageLoadingSkeleton } from "@/components/shared/design-system/feedback/loading-skeleton";
import { RiskEventMapping } from "@/components/shared/risk-event-mapping";
import { useAuth } from "@/contexts/auth-context";
import { api } from "@/lib/api";
import { getRiskEvent, linkRiskEvent } from "@/lib/api/risk-events";
import { canWriteInOrg } from "@/lib/auth-helpers";
import type { RiskEvent, RiskEventRiskLink } from "@/types/risk-event";

type RiskOption = Omit<RiskEventRiskLink, "code"> & { code?: string; organizationId?: string };

export default function RiskEventDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <RiskEventDetail key={id} id={id} />;
}

function RiskEventDetail({ id }: { id: string }) {
  const { token, user } = useAuth();
  const [item, setItem] = useState<RiskEvent>();
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [catalog, setCatalog] = useState<RiskEventRiskLink[]>();
  const [catalogError, setCatalogError] = useState(false);
  const [reloadCatalog, setReloadCatalog] = useState(0);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void getRiskEvent(token, id).then(
      (event) => { if (active) setItem(event); },
      () => { if (active) setLoadError(true); }
    );
    return () => { active = false; };
  }, [id, reload, token]);

  const organizationId = item?.organizationId;
  const canLink = !!organizationId && canWriteInOrg(user, organizationId);
  useEffect(() => {
    if (!canLink || !token || !organizationId) return;
    const controller = new AbortController();
    void api.get<RiskOption[]>(`/risks?org_id=${encodeURIComponent(organizationId)}`, token, { signal: controller.signal })
      .then((risks) => {
        if (controller.signal.aborted) return;
        setCatalog(risks
          .filter((risk) => risk.organizationId === organizationId)
          .map(({ id, code, title }) => ({ id, code: code ?? "", title })));
      })
      .catch(() => { if (!controller.signal.aborted) setCatalogError(true); });
    return () => { controller.abort(); };
  }, [canLink, organizationId, reloadCatalog, token]);

  if (loadError) {
    return (
      <PageStack>
        <CollectionErrorState title="Tidak dapat memuat kejadian risiko" message="Coba muat ulang detail kejadian." onReload={() => {
          setLoadError(false);
          setReload((value) => value + 1);
        }} />
      </PageStack>
    );
  }
  if (!item) {
    return <PageLoadingSkeleton><DetailLoadingSkeleton message="Memuat detail kejadian…" /></PageLoadingSkeleton>;
  }

  return (
    <PageStack>
      <CollectionPageHeader title="Detail Kejadian Risiko" showTitle subtitle={item.code} showSubtitle />
      <RiskEventMapping
        event={item}
        candidates={catalog}
        loading={canLink && !catalog && !catalogError}
        candidatesError={catalogError ? "Daftar risiko gagal dimuat." : undefined}
        onReloadCandidates={() => {
          setCatalogError(false);
          setReloadCatalog((value) => value + 1);
        }}
        onLink={canLink && token ? async (ids) => {
          const updated = await linkRiskEvent(token, item.id, ids);
          setItem(updated);
          toast.success("Risiko berhasil ditautkan.");
        } : undefined}
      />
    </PageStack>
  );
}
