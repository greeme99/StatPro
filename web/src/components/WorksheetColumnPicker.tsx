import { Database } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listWorksheets } from "../api";
import type { DataColumn, StoredWorksheet } from "../types";
import { Button } from "./Button";

export type ColumnSlot = { key: string; label: string; numeric?: boolean; optional?: boolean };
export type PickedColumns = Record<string, DataColumn | undefined>;

/** Numbers of a column in row order; missing and non-numeric cells are skipped. */
export function numericValues(column: DataColumn | undefined) {
  return (column?.values ?? []).filter((value): value is number => typeof value === "number" && Number.isFinite(value));
}

/** Pairs rows where every listed column holds a number. */
export function completeNumericRows(columns: Array<DataColumn | undefined>) {
  const length = Math.min(...columns.map((column) => column?.values.length ?? 0));
  const rows: number[][] = [];
  for (let index = 0; index < length; index += 1) {
    const row = columns.map((column) => column?.values[index]);
    if (row.every((value) => typeof value === "number" && Number.isFinite(value))) rows.push(row as number[]);
  }
  return rows;
}

/** Splits a numeric column by the labels of a group column, keeping first-seen group order. */
export function groupedValues(valueColumn: DataColumn | undefined, groupColumn: DataColumn | undefined) {
  const groups = new Map<string, number[]>();
  const length = Math.min(valueColumn?.values.length ?? 0, groupColumn?.values.length ?? 0);
  for (let index = 0; index < length; index += 1) {
    const value = valueColumn?.values[index];
    const group = groupColumn?.values[index];
    if (typeof value !== "number" || !Number.isFinite(value) || group === null || group === undefined || group === "") continue;
    const key = String(group);
    groups.set(key, [...(groups.get(key) ?? []), value]);
  }
  return groups;
}

/** Rows of subgroups: by a subgroup-label column when given, otherwise consecutive chunks of `size`. */
export function subgroupRows(valueColumn: DataColumn | undefined, subgroupColumn: DataColumn | undefined, size: number) {
  if (subgroupColumn) return [...groupedValues(valueColumn, subgroupColumn).values()];
  const values = numericValues(valueColumn);
  const rows: number[][] = [];
  for (let index = 0; index + size <= values.length; index += size) rows.push(values.slice(index, index + size));
  return rows;
}

/**
 * Loads columns from a saved worksheet into an analysis form.
 * Values are copied into the form; the worksheet itself is not changed.
 */
export function WorksheetColumnPicker({ slots, onApply, title = "작업표에서 불러오기" }: { slots: ColumnSlot[]; onApply: (picked: PickedColumns, worksheet: StoredWorksheet) => string | void; title?: string }) {
  const [searchParams] = useSearchParams();
  const requestedId = searchParams.get("worksheet");
  const [worksheets, setWorksheets] = useState<StoredWorksheet[] | null>(null);
  const [worksheetId, setWorksheetId] = useState(requestedId ?? "");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(Boolean(requestedId));

  useEffect(() => {
    if (!open || worksheets) return;
    let active = true;
    listWorksheets(100)
      .then((page) => { if (active) { const items = Array.isArray(page?.items) ? page.items : []; setWorksheets(items); setWorksheetId((current) => current || items[0]?.worksheet_id || ""); } })
      .catch(() => { if (active) { setWorksheets([]); setMessage("작업표 목록을 불러오지 못했습니다."); } });
    return () => { active = false; };
  }, [open, worksheets]);

  const selected = worksheets?.find((item) => item.worksheet_id === worksheetId) ?? null;
  const columnsFor = useMemo(() => (slot: ColumnSlot) => (selected?.worksheet.columns ?? []).filter((column) => !slot.numeric || column.data_type === "numeric"), [selected]);

  const slotKey = slots.map((slot) => `${slot.key}:${slot.numeric ? 1 : 0}:${slot.optional ? 1 : 0}`).join("|");
  useEffect(() => {
    if (!selected) return;
    const next: Record<string, string> = {};
    const used = new Set<string>();
    for (const slot of slots) {
      const all = columnsFor(slot);
      // A label slot (not numeric) prefers text columns, so group and part columns land in the right place.
      const candidates = slot.numeric ? all : [...all.filter((column) => column.data_type !== "numeric"), ...all.filter((column) => column.data_type === "numeric")];
      const pick = slot.optional ? "" : (candidates.find((column) => !used.has(column.name)) ?? candidates[0])?.name ?? "";
      if (pick) used.add(pick);
      next[slot.key] = pick;
    }
    setChoices(next);
    setMessage("");
  // Slots are compared by their key so inline arrays do not reset the choices on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, slotKey]);

  function apply() {
    if (!selected) return;
    const picked: PickedColumns = Object.fromEntries(slots.map((slot) => [slot.key, selected.worksheet.columns.find((column) => column.name === choices[slot.key])]));
    const missing = slots.filter((slot) => !slot.optional && !picked[slot.key]);
    if (missing.length) { setMessage(`${missing.map((slot) => slot.label).join(", ")}을(를) 선택하세요.`); return; }
    setMessage(onApply(picked, selected) || `${selected.worksheet.name}(revision ${selected.worksheet.revision})의 값을 불러왔습니다. 실행 전에 확인하세요.`);
  }

  return <details className="worksheet-column-picker" open={open} onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}>
    <summary><Database aria-hidden="true" /> {title}</summary>
    {worksheets === null ? <p className="supporting-copy">작업표 목록을 불러오는 중입니다.</p> : worksheets.length === 0 ? <p className="supporting-copy">저장된 작업표가 없습니다. 작업표 화면에서 데이터를 가져오면 여기서 고를 수 있습니다.</p> : <div className="inline-fields">
      <label className="field"><span>작업표</span><select value={worksheetId} onChange={(event) => setWorksheetId(event.target.value)}>{worksheets.map((item) => <option key={item.worksheet_id} value={item.worksheet_id}>{item.worksheet.name} · {item.worksheet.row_count}행</option>)}</select></label>
      {slots.map((slot) => <label className="field" key={slot.key}><span>{slot.label}</span><select value={choices[slot.key] ?? ""} onChange={(event) => setChoices((current) => ({ ...current, [slot.key]: event.target.value }))}>{slot.optional && <option value="">사용 안 함</option>}{columnsFor(slot).map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select></label>)}
      <div className="form-actions"><Button type="button" onClick={apply}>값 불러오기</Button></div>
    </div>}
    {message && <p className="status-text" role="status">{message}</p>}
  </details>;
}
