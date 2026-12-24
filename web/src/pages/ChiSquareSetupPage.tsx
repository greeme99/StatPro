import { AlertTriangle, ArrowLeft, Play, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createChiSquareIndependenceRun } from "../api";
import { Button } from "../components/Button";
import { WorksheetColumnPicker } from "../components/WorksheetColumnPicker";
import { useDraftState } from "../useDraftState";

const runId = () => `chi-square-${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}`;
const MAX_CATEGORIES = 10;

/** Counts every (row label, column label) pair of two category columns, keeping first-seen order. */
export function crossTabulate(rowValues: readonly unknown[], columnValues: readonly unknown[]) {
  const rows: string[] = [];
  const columns: string[] = [];
  const cells = new Map<string, number>();
  const length = Math.min(rowValues.length, columnValues.length);
  for (let index = 0; index < length; index += 1) {
    const row = rowValues[index];
    const column = columnValues[index];
    if (row === null || row === undefined || row === "" || column === null || column === undefined || column === "") continue;
    const rowKey = String(row);
    const columnKey = String(column);
    if (!rows.includes(rowKey)) rows.push(rowKey);
    if (!columns.includes(columnKey)) columns.push(columnKey);
    const key = `${rowKey}\u0000${columnKey}`;
    cells.set(key, (cells.get(key) ?? 0) + 1);
  }
  return { rows, columns, counts: rows.map((row) => columns.map((column) => cells.get(`${row}\u0000${column}`) ?? 0)) };
}

export function ChiSquareSetupPage() {
  const navigate = useNavigate(); const [id, setId] = useState(runId); const [alpha, setAlpha] = useDraftState("alpha", "0.05"); const [rows, setRows] = useDraftState("rows", ["주간", "야간"]); const [columns, setColumns] = useDraftState("columns", ["합격", "불합격"]); const [counts, setCounts] = useDraftState("counts", [[90, 10], [70, 30]]); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  function updateCount(row: number, column: number, value: string) { const next = Number(value); setCounts((current) => current.map((items, index) => index === row ? items.map((count, countIndex) => countIndex === column ? next : count) : items)); }
  function addRow() { setRows((items) => [...items, `행 ${items.length + 1}`]); setCounts((current) => [...current, columns.map(() => 0)]); }
  function addColumn() { setColumns((items) => [...items, `열 ${items.length + 1}`]); setCounts((current) => current.map((items) => [...items, 0])); }
  function removeRow(row: number) { setRows((items) => items.filter((_, index) => index !== row)); setCounts((current) => current.filter((_, index) => index !== row)); }
  function removeColumn(column: number) { setColumns((items) => items.filter((_, index) => index !== column)); setCounts((current) => current.map((items) => items.filter((_, index) => index !== column))); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const a = Number(alpha);
    const rowNames = rows.map((name) => name.trim());
    const columnNames = columns.map((name) => name.trim());
    if (!rowNames.every(Boolean) || !columnNames.every(Boolean) || new Set(rowNames).size !== rowNames.length || new Set(columnNames).size !== columnNames.length || counts.flat().some((value) => !Number.isInteger(value) || value < 0) || !(a >= 0.001 && a <= 0.5)) { setError("서로 다른 범주 이름, 0 이상의 정수 도수, 0.001~0.5 사이 유의수준을 입력하세요."); return; }
    setError(""); setLoading(true);
    try { await createChiSquareIndependenceRun({ run_id: id, rows: rowNames, columns: columnNames, counts, alpha: a }); navigate(`/runs/${id}`); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "분석을 실행하지 못했습니다."); }
    finally { setLoading(false); }
  }
  return <div className="page form-page" data-density="comfortable"><Link className="back-link" to="/analyses"><ArrowLeft aria-hidden="true" /> 분석 선택</Link><section className="page-heading"><span className="eyebrow">범주형 분석</span><h1>카이제곱 독립성 검정 설정</h1><p>두 범주형 변수의 연관성을 분할표(행·열 각 2~{MAX_CATEGORIES}개)로 검토합니다.</p></section>{error && <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><p>{error}</p></div>}<form className="analysis-form" onSubmit={submit}><section className="form-panel"><header><span className="step-index">01</span><h2>실행 정보</h2></header><div className="inline-fields"><label className="field"><span>Run ID</span><input value={id} onChange={(event) => setId(event.target.value)} /></label><label className="field"><span>유의수준 α</span><input type="number" min="0.001" max="0.5" step="0.001" value={alpha} onChange={(event) => setAlpha(event.target.value)} /></label></div></section><section className="form-panel"><header><span className="step-index">02</span><h2>관측 도수</h2></header><WorksheetColumnPicker slots={[{ key: "row", label: "행 범주 열" }, { key: "column", label: "열 범주 열" }]} onApply={(picked) => { const table = crossTabulate(picked.row?.values ?? [], picked.column?.values ?? []); if (table.rows.length < 2 || table.columns.length < 2) return "두 열 모두 서로 다른 값이 2개 이상 있어야 합니다."; if (table.rows.length > MAX_CATEGORIES || table.columns.length > MAX_CATEGORIES) return `범주는 행·열 각각 ${MAX_CATEGORIES}개까지입니다. 범주가 적은 열을 고르세요.`; setRows(table.rows); setColumns(table.columns); setCounts(table.counts); }} /><div className="inline-fields">{columns.map((name, index) => <label className="field" key={index}><span>열 범주 {index + 1}</span><input value={name} onChange={(event) => setColumns((items) => items.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /></label>)}</div>{rows.map((name, row) => <div className="inline-fields" key={row}><label className="field"><span>행 범주 {row + 1}</span><input value={name} onChange={(event) => setRows((items) => items.map((item, itemIndex) => itemIndex === row ? event.target.value : item))} /></label>{columns.map((column, index) => <label className="field" key={index}><span>{column || `열 ${index + 1}`} 도수</span><input type="number" min="0" step="1" value={counts[row][index]} onChange={(event) => updateCount(row, index, event.target.value)} /></label>)}{rows.length > 2 && <Button type="button" variant="ghost" onClick={() => removeRow(row)} icon={<Trash2 aria-hidden="true" />} aria-label={`${name || `행 ${row + 1}`} 행 삭제`}>행 삭제</Button>}</div>)}<div className="form-actions">{rows.length < MAX_CATEGORIES && <Button type="button" onClick={addRow} icon={<Plus aria-hidden="true" />}>행 추가</Button>}{columns.length < MAX_CATEGORIES && <Button type="button" onClick={addColumn} icon={<Plus aria-hidden="true" />}>열 추가</Button>}{columns.length > 2 && <Button type="button" variant="ghost" onClick={() => removeColumn(columns.length - 1)} icon={<Trash2 aria-hidden="true" />}>마지막 열 삭제</Button>}</div></section><aside className="method-note"><strong>해석 전 확인</strong><p>각 관측은 독립적이며 하나의 셀에 한 번만 포함되어야 합니다. 기대도수가 작은 셀은 결과 화면의 경고를 검토하세요.</p></aside><div className="form-actions"><Button type="submit" variant="primary" loading={loading} icon={<Play />}>카이제곱 검정 실행</Button></div></form></div>;
}
