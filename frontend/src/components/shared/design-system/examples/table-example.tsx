"use client";
import { CollectionColumnPicker, useCollectionColumns } from "../collections/collection-column-picker";
import { CreatedAtHead, CreatedAtCell } from "../collections/collection-created-at";
import { useCollectionSorting } from "../collections/collection-sorting";
import { riskRegisterActionsWidth, riskRegisterColumns } from "../domain/risk-register-columns";
import riskTableStyles from "../domain/risk-register-table.module.css";

import { useRef, useState } from "react";
import { formatRiskScore, getRiskLevelFromNilai } from "@/lib/risk";
import {
  ActionIconButton,
  CollectionTableCard,
  CollectionPagination,
  CollectionEmptyState,
  CollectionTableHead,
  CollectionTableHeader,
  CollectionTableHeaderRow,
  CollectionToolbar,
  CollectionSearchField,
  CollectionSelectionBar,
  DestructiveButton,
  DynamicTableFilters,
  RiskTableIdentity,
  RiskCategoryIndicator,
  RiskTableScore,
} from "@/components/shared/design-system";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CollectionCode } from "@/components/shared/design-system/collections/collection-code";
import { Checkbox } from "@/components/ui/checkbox";
import { RiskExportButton } from "../actions/risk-export-button";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";

const rows = [
  { createdAt: "2026-10-01T09:00:00Z", id: "MR-0001", title: "Kegagalan pengiriman notifikasi otomatis sinyal kewaspadaan dini penyakit", status: "Aktif", score: 14, monitoring: { q1: "final", q2: "final", q3: "final", q4: "final" }, unit: "Direktorat Surveilans dan Karantina Kesehatan", category: "Operasional" },
  { createdAt: "2026-10-02T09:00:00Z", id: "MR-0002", title: "Ketersediaan logistik", status: "Draf", score: 12, monitoring: { q1: "final", q2: "draft" }, unit: "Logistik", category: "Operasional" },
  { createdAt: "2026-10-03T09:00:00Z", id: "MR-0003", title: "Kapasitas layanan", status: "Aktif", score: 15, monitoring: { q1: "final", q2: "final", q3: "final" }, unit: "Pelayanan", category: "Strategis" },
  { createdAt: "2026-10-04T09:00:00Z", id: "MR-0004", title: "Ketepatan data program", status: "Aktif", score: 10, monitoring: { q1: "final", q2: "final" }, unit: "Surveilans", category: "Kepatuhan" },
  { createdAt: "2026-10-05T09:00:00Z", id: "MR-0005", title: "Gangguan sistem informasi", status: "Diarsipkan", score: 8, monitoring: { q1: "draft" }, unit: "TI", category: "Operasional" },
  { createdAt: "2026-10-06T09:00:00Z", id: "MR-0006", title: "Ketersediaan tenaga", status: "Draf", score: 6, monitoring: {}, unit: "Pelayanan", category: "Strategis" },
];

const [codeColumn, ...exampleColumns] = riskRegisterColumns;
const selectionWidth = 40;

export function TableExample() {
  const { visible: columns, picker } = useCollectionColumns(exampleColumns);
  const tableMinWidth = columns.reduce((width, column) => width + column.width, codeColumn.width + selectionWidth + riskRegisterActionsWidth);
  const [status, setStatus] = useState("Semua");
  const [search, setSearch] = useState("");
  const [hasChildren, setHasChildren] = useState(true);
  const [organization, setOrganization] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLButtonElement>(null);
  const filtered = rows.filter(row => (!hasChildren || organization === "all" || row.unit === organization) && (status === "Semua" || row.status === status) && `${row.title} ${row.unit}`.toLowerCase().includes(search.toLowerCase()));
  const collectionSort = useCollectionSorting(filtered,{Risiko:r=>r.title,Status:r=>r.status,Skor:r=>r.score,Kategori:r=>r.category,"Nama Organisasi":r=>r.unit});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(collectionSort.rows.length / pageSize)));
  const visible = collectionSort.rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const allSelected = visible.length > 0 && visible.every((row) => selected.includes(row.id));
  const someSelected = visible.some((row) => selected.includes(row.id));
  const selectedRows = visible.filter((row) => selected.includes(row.id));
  const draftCount = selectedRows.filter((row) => row.status === "Draf").length;
  const archiveCount = selectedRows.filter((row) => row.status === "Aktif").length;

  return (
    <div className={`space-y-4 ${riskTableStyles.register}`}>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={hasChildren} onCheckedChange={(checked) => { setHasChildren(checked === true); setOrganization("all"); setPage(1); }} />Organisasi memiliki child</label>
      <CollectionToolbar
        actions={
          <RiskExportButton
            showIcon={false}
            disabled={visible.length === 0}
            onClick={() => toast.info("Ekspor mencakup semua risiko contoh sesuai filter.")}
          />
        }
        leading={
          <DynamicTableFilters
            growSearch
            triggerLabel="Filter"
            showTriggerIcon={false}
            organizationFilterVisible={hasChildren}
            columns={<CollectionColumnPicker {...picker} showIcons={false} />}
            search={<CollectionSearchField value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Cari risiko contoh" placeholder="Cari risiko..." />}
            fields={[
              {
                id: "organization", organizationScope: true, label: "Organisasi",
                value: organization,
                onChange(value) { setOrganization(value); setPage(1); },
                options: [
                  { value: "all", label: "Semua organisasi" },
                  ...Array.from(new Set(rows.map(row => row.unit))).map(value => ({ value, label: value })),
                ],
              },
              {
                id: "status", label: "Status", value: status, defaultValue: "Semua",
                onChange: setStatus,
                options: ["Semua", "Aktif", "Draf", "Diarsipkan"].map(value => ({ value, label: value })),
              },
            ]}
          />
        }

      />
      <CollectionTableCard sorting={collectionSort.controls} stickyActions>
        <Table aria-label="Tabel referensi risiko" className={`table-fixed ${riskTableStyles.table}`} style={{ minWidth: tableMinWidth }}>
          <colgroup>
            <col style={{ width: codeColumn.width }} />
            <col style={{ width: selectionWidth }} />
            {columns.map((column) => (
              <col key={column.id} style={column.id === "risk" ? undefined : { width: column.width }} />
            ))}
            <col style={{ width: riskRegisterActionsWidth }} />
          </colgroup>
          <CollectionTableHeader>
            <CollectionTableHeaderRow>
              <CollectionTableHead className="text-start">{codeColumn.label}</CollectionTableHead>
              <CollectionTableHead className="px-0 text-center">
                <Checkbox ref={selectAllRef} aria-label="Pilih semua risiko contoh" className={riskTableStyles.selectRisks} checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  disabled={!visible.length} onCheckedChange={(checked) => setSelected(checked ? visible.map((row) => row.id) : [])} />
              </CollectionTableHead>
              {columns.map(({ id, label }) => id === "created"
                ? <CreatedAtHead key={id} />
                : <CollectionTableHead key={id} className="text-start">{label}</CollectionTableHead>
              )}
              <CollectionTableHead data-collection-action=""><span className="sr-only">Aksi</span></CollectionTableHead>
            </CollectionTableHeaderRow>
          </CollectionTableHeader>
          <TableBody>
            {visible.length === 0 && <TableRow><TableCell colSpan={columns.length + 3}><CollectionEmptyState title="Tidak ada risiko yang cocok" description="Ubah pencarian atau status." /></TableCell></TableRow>}
            {visible.map((row) => (
              <TableRow key={row.id} data-state={selected.includes(row.id) ? "selected" : undefined}>
                <TableCell><CollectionCode code={row.id} href={`#table-example-${row.id}`} /></TableCell>
                <TableCell className="px-0 text-center"><Checkbox aria-label={`Pilih ${row.title}`} checked={selected.includes(row.id)}
                  onCheckedChange={(checked) => setSelected((current) => checked ? [...current, row.id] : current.filter((id) => id !== row.id))} /></TableCell>
                {columns.map(({ id }) => {
                  if (id === "risk") return <TableCell key={id} id={`table-example-${row.id}`}><RiskTableIdentity title={row.title} wrap /></TableCell>;
                  if (id === "category") return <TableCell key={id}><RiskCategoryIndicator showDot={false} category={row.category} /></TableCell>;
                  if (id === "score") return <TableCell key={id} className="text-start"><RiskTableScore score={formatRiskScore(row.score)} level={getRiskLevelFromNilai(row.score)} /></TableCell>;
                  if (id === "created") return <CreatedAtCell key={id} record={row} />;
                  if (id === "status") {
                    return <TableCell key={id}><Badge variant="secondary" className={row.status === "Aktif" ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300" : row.status === "Draf" ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : ""}>{row.status}</Badge></TableCell>;
                  }
                  return <TableCell key={id} className="whitespace-normal wrap-anywhere">{row.unit}</TableCell>;
                })}
                <TableCell data-collection-action="" className="text-center">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <ActionIconButton aria-label={`Aksi risiko ${row.id}`} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setSelected((current) => current.includes(row.id)
                        ? current.filter((id) => id !== row.id)
                        : [...current, row.id]
                      )}>
                        {selected.includes(row.id) ? "Batalkan pilihan" : "Pilih risiko"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      <CollectionPagination itemLabel="risiko contoh" page={currentPage} pageSize={pageSize} pageSizeOptions={[5, 10, 20]} total={collectionSort.rows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
      </CollectionTableCard>
      <CollectionSelectionBar
        count={selectedRows.length}
        onClear={() => {
          setSelected([]);
          selectAllRef.current?.focus();
        }}
      >
        {draftCount > 0 && (
          <DestructiveButton size="sm" onClick={() => toast.info(`${draftCount} draf contoh siap ditinjau sebelum dihapus.`)}>
            Hapus draf ({draftCount})
          </DestructiveButton>
        )}
        {archiveCount > 0 && (
          <DestructiveButton size="sm" onClick={() => toast.info(`${archiveCount} risiko contoh siap ditinjau sebelum diarsipkan.`)}>
            Arsipkan ({archiveCount})
          </DestructiveButton>
        )}
        <RiskExportButton
          variant="default"
          size="sm"
          showIcon={false}
          selectedCount={selectedRows.length}
          onClick={() => toast.info(`Ekspor mencakup ${selectedRows.length} risiko contoh terpilih.`)}
        />
      </CollectionSelectionBar>
    </div>
  );
}
