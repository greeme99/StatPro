import { AlertTriangle, ArrowLeft, ArrowRight, Database, Download, Filter, ListFilter, Pencil, Save, Sigma } from "lucide-react";
import { type FormEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { addDerivedNumericColumn, filterWorksheetRows, getWorksheet, innerJoinWorksheet, listWorksheets, renameWorksheetColumn, replaceWorksheetCell, selectWorksheetColumns, sortWorksheetRows } from "../api";
import { Button } from "../components/Button";
import type { DataColumn, StoredWorksheet } from "../types";
import { downloadWorksheetCsv } from "../worksheetExport";

type SelectedCell = { rowIndex: number; column: DataColumn };

const dataTypeLabels: Record<string, string> = { numeric: "숫자", text: "문자", boolean: "참/거짓", datetime: "날짜·시간" };
const dataTypeLabel = (type: string) => dataTypeLabels[type] ?? type;

function koreanCellError(message: string) {
  if (/is not numeric/i.test(message)) return "숫자 열에는 숫자만 입력할 수 있습니다.";
  if (/is not (a )?bool/i.test(message)) return "참/거짓 열에는 true 또는 false만 입력할 수 있습니다.";
  if (/datetime|ISO/i.test(message)) return "날짜·시간 열에는 2026-01-31T08:00:00 같은 형식으로 입력하세요.";
  return message;
}

function displayCellValue(column: DataColumn, value: DataColumn["values"][number]) {
  if (value === null) return null;
  if (column.data_type === "numeric" && typeof value === "number") return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 6 }).format(value);
  if (column.data_type === "datetime" && typeof value === "string") return value.replace("T", " ").replace(/(?:\.\d+)?(?:Z)?$/, "");
  return String(value);
}

export function WorksheetPage() {
  const { worksheetId = "" } = useParams();
  const editorRef = useRef<HTMLInputElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [stored, setStored] = useState<StoredWorksheet | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<SelectedCell | null>(null);
  const [filterOperator, setFilterOperator] = useState("equals");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [transformationSummary, setTransformationSummary] = useState<{ revision: number; rows: number } | null>(null);
  const [cellError, setCellError] = useState("");
  const [joinCandidates, setJoinCandidates] = useState<StoredWorksheet[] | null>(null);
  const [rightWorksheetId, setRightWorksheetId] = useState("");

  useEffect(() => {
    let active = true;
    listWorksheets(100)
      .then((page) => {
        if (!active || !Array.isArray(page?.items)) return;
        const others = page.items.filter((item) => item.worksheet_id !== worksheetId);
        setJoinCandidates(others);
        setRightWorksheetId((current) => current || others[0]?.worksheet_id || "");
      })
      .catch(() => { if (active) setJoinCandidates(null); });
    return () => { active = false; };
  }, [worksheetId]);
  const rightWorksheet = joinCandidates?.find((item) => item.worksheet_id === rightWorksheetId)?.worksheet ?? null;

  useEffect(() => {
    let active = true;
    getWorksheet(worksheetId)
      .then((value) => { if (active) { setStored(value); setSelectedColumn(value.worksheet.columns[0]?.name ?? null); } })
      .catch((requestError) => { if (active) setError(requestError instanceof Error ? requestError.message : "작업표를 불러오지 못했습니다."); });
    return () => { active = false; };
  }, [worksheetId]);

  useEffect(() => {
    if (!selectedCell) return;
    editorRef.current?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); closeEditor(); return; }
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = [...drawerRef.current.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]")].filter((element) => !element.hasAttribute("disabled"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [selectedCell]);
  const profile = useMemo(() => stored?.worksheet.columns.find((column) => column.name === selectedColumn) ?? null, [stored, selectedColumn]);
  const numericRange = useMemo(() => {
    if (!profile || profile.data_type !== "numeric") return null;
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (const value of profile.values) {
      if (typeof value === "number") { min = Math.min(min, value); max = Math.max(max, value); }
    }
    return Number.isFinite(min) ? { min, max } : null;
  }, [profile]);

  function openEditor(event: MouseEvent<HTMLButtonElement>, cell: SelectedCell) {
    triggerRef.current = event.currentTarget;
    setSelectedCell(cell);
  }

  function closeEditor() {
    setSelectedCell(null);
    setCellError("");
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stored || !selectedCell) return;
    const form = new FormData(event.currentTarget);
    const raw = String(form.get("value") ?? "");
    if (selectedCell.column.data_type === "numeric" && raw.trim() !== "" && !Number.isFinite(Number(raw))) {
      setCellError("숫자 열에는 숫자만 입력할 수 있습니다. 비워 두면 결측값으로 저장됩니다.");
      editorRef.current?.focus();
      return;
    }
    setBusy(true);
    setCellError("");
    try {
      const revised = await replaceWorksheetCell(worksheetId, {
        expected_storage_version: stored.storage_version,
        row_index: selectedCell.rowIndex,
        column_name: selectedCell.column.name,
        value: raw === "" ? null : raw,
      });
      setStored(revised);
      closeEditor();
    } catch (requestError) {
      setCellError(requestError instanceof Error ? koreanCellError(requestError.message) : "셀을 저장하지 못했습니다.");
    } finally { setBusy(false); }
  }

  async function applyTransformation(work: () => Promise<StoredWorksheet>) {
    setBusy(true);
    setError("");
    try {
      const revised = await work();
      setStored(revised);
      setSelectedColumn(revised.worksheet.columns[0]?.name ?? null);
      setTransformationSummary({ revision: revised.worksheet.revision, rows: revised.worksheet.row_count });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "작업표 변환을 저장하지 못했습니다.");
    } finally { setBusy(false); }
  }

  function handleFilterRows(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stored) return;
    const form = new FormData(event.currentTarget);
    const operator = String(form.get("operator") ?? "equals") as "equals" | "not_equals" | "greater_than" | "greater_or_equal" | "less_than" | "less_or_equal" | "contains" | "is_missing" | "is_not_missing";
    const rawValue = String(form.get("value") ?? "");
    void applyTransformation(() => filterWorksheetRows(worksheetId, {
      expected_storage_version: stored.storage_version,
      column_name: String(form.get("column_name") ?? ""),
      operator,
      value: operator === "is_missing" || operator === "is_not_missing" ? undefined : rawValue,
    }));
  }

  function handleSortRows(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stored) return;
    const form = new FormData(event.currentTarget);
    void applyTransformation(() => sortWorksheetRows(worksheetId, {
      expected_storage_version: stored.storage_version,
      column_name: String(form.get("column_name") ?? ""),
      descending: form.get("descending") === "on",
    }));
  }

  function handleDerivedColumn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stored) return;
    const form = new FormData(event.currentTarget);
    const operation = String(form.get("operation") ?? "copy") as "copy" | "add" | "subtract" | "multiply" | "divide";
    const operandMode = String(form.get("operand_mode") ?? "column");
    const rawConstant = String(form.get("operand_constant") ?? "").trim();
    void applyTransformation(() => addDerivedNumericColumn(worksheetId, {
      expected_storage_version: stored.storage_version,
      column_name: String(form.get("column_name") ?? "").trim(),
      source_column: String(form.get("source_column") ?? ""),
      operation,
      ...(operation === "copy" ? {} : operandMode === "column"
        ? { operand_column: String(form.get("operand_column") ?? "") }
        : { operand_constant: Number(rawConstant) }),
    }));
  }

  function handleInnerJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stored) return;
    const form = new FormData(event.currentTarget);
    void applyTransformation(() => innerJoinWorksheet(worksheetId, {
      expected_storage_version: stored.storage_version,
      right_worksheet_id: String(form.get("right_worksheet_id") ?? "").trim(),
      left_column: String(form.get("left_column") ?? ""),
      right_column: String(form.get("right_column") ?? "").trim(),
    }));
  }

  function handleSelectColumns(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stored) return;
    const form = new FormData(event.currentTarget);
    void applyTransformation(() => selectWorksheetColumns(worksheetId, {
      expected_storage_version: stored.storage_version,
      column_names: form.getAll("column_names").map(String),
    }));
  }

  function handleRenameColumn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stored) return;
    const form = new FormData(event.currentTarget);
    void applyTransformation(() => renameWorksheetColumn(worksheetId, {
      expected_storage_version: stored.storage_version,
      column_name: String(form.get("column_name") ?? ""),
      new_column_name: String(form.get("new_column_name") ?? "").trim(),
    }));
  }

  if (!stored) return <div className="page" data-density="compact">{error ? <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><p>{error}</p></div> : <div className="skeleton page-skeleton" aria-label="작업표 불러오는 중" />}</div>;
  const { worksheet } = stored;
  const visibleRows = Math.min(worksheet.row_count, 200);
  const numericColumns = worksheet.columns.filter((column) => column.data_type === "numeric");

  return <div className="page worksheet-page" data-density="compact">
    <Link className="back-link" to="/data"><ArrowLeft aria-hidden="true" /> 작업표 목록</Link>
    <section className="result-header"><div><span className="eyebrow">작업표</span><h1>{worksheet.name}</h1><p>{worksheet.worksheet_id} · revision {worksheet.revision} · {worksheet.row_count}행 × {worksheet.columns.length}열</p></div><div className="result-actions"><Link className="button button-primary" to={`/analyses?worksheet=${encodeURIComponent(worksheet.worksheet_id)}&revision=${worksheet.revision}`}>분석 선택 <ArrowRight aria-hidden="true" /></Link><Button type="button" icon={<Download />} onClick={() => downloadWorksheetCsv(worksheet)}>현재 revision CSV 저장</Button><span className="status-badge status-approved">저장됨</span></div></section>
    {error && <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><p>{error}</p></div>}
    {transformationSummary && <aside className="method-note transformation-summary" aria-live="polite"><strong>새 revision {transformationSummary.revision}이 저장되었습니다.</strong><p>결과 작업표는 {transformationSummary.rows}행입니다. 이전 revision은 변경되지 않았습니다.</p><Link to="/data">작업표 목록에서 revision 확인</Link></aside>}
    <section className="worksheet-layout">
      <aside className="panel column-profile"><header className="panel-heading"><div><span className="eyebrow">열 정보</span><h2>{profile?.name ?? "열 선택"}</h2></div><Database aria-hidden="true" /></header>{profile && <dl><div><dt>타입</dt><dd>{dataTypeLabel(profile.data_type)}</dd></div><div><dt>결측</dt><dd>{profile.missing_count}</dd></div>{numericRange && <><div><dt>최솟값</dt><dd>{numericRange.min}</dd></div><div><dt>최댓값</dt><dd>{numericRange.max}</dd></div></>}</dl>}</aside>
      <article className="panel worksheet-grid-panel"><header className="panel-heading"><div><span className="eyebrow">데이터 표</span><h2>데이터</h2></div><span>최대 200행 표시</span></header><div className="table-scroll worksheet-scroll"><table className="worksheet-table"><caption className="sr-only">{worksheet.name} 데이터, {worksheet.row_count}행 {worksheet.columns.length}열</caption><thead><tr><th scope="col">행</th>{worksheet.columns.map((column) => <th scope="col" key={column.name} className={column.data_type === "numeric" ? "is-numeric" : ""}><button type="button" className={selectedColumn === column.name ? "is-selected" : ""} aria-pressed={selectedColumn === column.name} onClick={() => setSelectedColumn(column.name)}>{column.name}<small>{dataTypeLabel(column.data_type)} · 결측 {column.missing_count}</small></button></th>)}</tr></thead><tbody>{Array.from({ length: visibleRows }, (_, rowIndex) => <tr key={rowIndex}><th scope="row">{rowIndex + 1}</th>{worksheet.columns.map((column) => { const value = column.values[rowIndex]; return <td key={column.name} className={column.data_type === "numeric" ? "is-numeric" : ""}><button type="button" className="cell-button" onClick={(event) => openEditor(event, { rowIndex, column })} aria-label={`행 ${rowIndex + 1}, 열 ${column.name}, 값 ${value === null ? "결측" : String(value)} 편집`}>{value === null ? <span className="missing-value">—<span className="sr-only">결측</span></span> : displayCellValue(column, value)}</button></td>; })}</tr>)}</tbody></table></div>{worksheet.row_count > visibleRows && <p className="table-limit-note">성능 보호를 위해 처음 200행만 표시합니다. 원본에는 {worksheet.row_count}행이 보존됩니다.</p>}</article>
    </section>
    <section className="worksheet-tools-grid" aria-label="작업표 변환">
      <article className="panel"><header className="panel-heading"><div><span className="eyebrow">행 필터</span><h2>행 필터</h2></div><Filter aria-hidden="true" /></header><p className="supporting-copy">조건에 맞는 행만 남긴 새 revision을 만듭니다. 원본 데이터와 이전 revision은 바뀌지 않습니다.</p><form className="form-stack" onSubmit={handleFilterRows}><label className="field">열<select name="column_name" defaultValue={worksheet.columns[0]?.name}>{worksheet.columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select></label><label className="field">조건<select name="operator" value={filterOperator} onChange={(event) => setFilterOperator(event.target.value)}><option value="equals">같음</option><option value="not_equals">같지 않음</option><option value="greater_than">초과 (숫자)</option><option value="greater_or_equal">이상 (숫자)</option><option value="less_than">미만 (숫자)</option><option value="less_or_equal">이하 (숫자)</option><option value="contains">포함 (텍스트)</option><option value="is_missing">결측값임</option><option value="is_not_missing">결측값 아님</option></select></label><label className="field">값<input name="value" aria-label="필터 값" disabled={filterOperator === "is_missing" || filterOperator === "is_not_missing"} /><small>{filterOperator === "is_missing" || filterOperator === "is_not_missing" ? "이 조건은 값을 입력하지 않습니다." : "선택한 열 타입에 맞는 값을 입력하세요."}</small></label><Button type="submit" loading={busy} icon={<Filter />}>필터 revision 저장</Button></form></article>
      <article className="panel"><header className="panel-heading"><div><span className="eyebrow">행 정렬</span><h2>행 정렬</h2></div><ListFilter aria-hidden="true" /></header><p className="supporting-copy">결측값은 항상 마지막에 유지하며, 같은 값은 기존 순서를 보존합니다.</p><form className="form-stack" onSubmit={handleSortRows}><label className="field">정렬 열<select name="column_name" defaultValue={worksheet.columns[0]?.name}>{worksheet.columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select></label><label className="check-field"><input name="descending" type="checkbox" /><span>내림차순</span></label><Button type="submit" loading={busy} icon={<ListFilter />}>정렬 revision 저장</Button></form></article>
      <article className="panel"><header className="panel-heading"><div><span className="eyebrow">열 선택</span><h2>열 선택</h2></div><ListFilter aria-hidden="true" /></header><p className="supporting-copy">선택한 열만 원래 순서대로 새 revision에 보존합니다. 하나 이상을 선택해야 합니다.</p><form className="form-stack" onSubmit={handleSelectColumns}><fieldset className="field"><legend>보존할 열</legend>{worksheet.columns.map((column) => <label className="check-field" key={column.name}><input name="column_names" type="checkbox" value={column.name} defaultChecked /><span>{column.name}</span></label>)}</fieldset><Button type="submit" loading={busy} icon={<ListFilter />}>선택 열 revision 저장</Button></form></article>
      <article className="panel"><header className="panel-heading"><div><span className="eyebrow">열 이름</span><h2>열 이름 변경</h2></div><Pencil aria-hidden="true" /></header><p className="supporting-copy">열 값과 순서는 유지하고, 고유한 새 이름을 가진 revision을 만듭니다.</p><form className="form-stack" onSubmit={handleRenameColumn}><label className="field">현재 열<select name="column_name" defaultValue={worksheet.columns[0]?.name}>{worksheet.columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select></label><label className="field">새 열 이름<input name="new_column_name" required /></label><Button type="submit" loading={busy} icon={<Pencil />}>열 이름 revision 저장</Button></form></article>
      <article className="panel"><header className="panel-heading"><div><span className="eyebrow">파생 열</span><h2>파생 숫자 열</h2></div><Sigma aria-hidden="true" /></header><p className="supporting-copy">임의 수식은 실행하지 않습니다. 숫자 열의 복사·사칙연산만 새 열로 저장합니다.</p>{numericColumns.length ? <form className="form-stack" onSubmit={handleDerivedColumn}><label className="field">새 열 이름<input name="column_name" required /></label><label className="field">기준 열<select name="source_column" defaultValue={numericColumns[0]?.name}>{numericColumns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select></label><label className="field">연산<select name="operation" defaultValue="copy"><option value="copy">복사</option><option value="add">더하기</option><option value="subtract">빼기</option><option value="multiply">곱하기</option><option value="divide">나누기</option></select></label><label className="field">피연산자 유형<select name="operand_mode" defaultValue="column"><option value="column">숫자 열</option><option value="constant">상수</option></select></label><label className="field">피연산자 열<select name="operand_column" defaultValue={numericColumns[0]?.name}>{numericColumns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select></label><label className="field">피연산자 상수<input name="operand_constant" type="number" step="any" defaultValue="1" /></label><Button type="submit" loading={busy} icon={<Sigma />}>파생 열 revision 저장</Button></form> : <p className="state-message">파생 숫자 열에는 하나 이상의 숫자 열이 필요합니다.</p>}</article>
      <article className="panel"><header className="panel-heading"><div><span className="eyebrow">작업표 조인</span><h2>단일 키 내부 조인</h2></div><Database aria-hidden="true" /></header><p className="supporting-copy">현재 작업표를 왼쪽으로 유지하고, 일치한 비결측 키 행만 새 revision에 저장합니다. 오른쪽 작업표 ID와 digest가 변환 이력에 고정됩니다.</p><form className="form-stack" onSubmit={handleInnerJoin}><label className="field">왼쪽 키 열<select name="left_column" defaultValue={worksheet.columns[0]?.name}>{worksheet.columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select></label>{joinCandidates && joinCandidates.length > 0 ? <><label className="field">오른쪽 작업표<select name="right_worksheet_id" value={rightWorksheetId} onChange={(event) => setRightWorksheetId(event.target.value)}>{joinCandidates.map((item) => <option key={item.worksheet_id} value={item.worksheet_id}>{item.worksheet.name} · {item.worksheet.row_count}행</option>)}</select></label><label className="field">오른쪽 키 열<select key={rightWorksheetId} name="right_column" defaultValue={rightWorksheet?.columns[0]?.name}>{rightWorksheet?.columns.map((column) => <option key={column.name} value={column.name}>{column.name} · {dataTypeLabel(column.data_type)}</option>)}</select><small>키 타입이 같아야 하며, 키 이외의 중복 열 이름은 허용하지 않습니다.</small></label></> : <><label className="field">오른쪽 작업표 ID<input name="right_worksheet_id" required placeholder="예: ws_1234567890abcdef" /><small>{joinCandidates ? "조인할 다른 작업표가 없습니다. 먼저 데이터를 가져오세요." : "작업표 목록에 표시된 ID를 입력하세요."}</small></label><label className="field">오른쪽 키 열<input name="right_column" required placeholder="예: part" /><small>키 타입이 같아야 하며, 키 이외의 중복 열 이름은 허용하지 않습니다.</small></label></>}<Button type="submit" loading={busy} icon={<Database />}>내부 조인 revision 저장</Button></form></article>
    </section>
    {selectedCell && <><button className="drawer-scrim" type="button" aria-label="셀 편집 닫기" onClick={closeEditor} /><aside ref={drawerRef} className="detail-drawer cell-editor" role="dialog" aria-modal="true" aria-labelledby="cell-editor-title"><header><div><span className="eyebrow">셀 편집</span><h2 id="cell-editor-title">{selectedCell.column.name} · 행 {selectedCell.rowIndex + 1}</h2></div><button className="icon-button" type="button" aria-label="닫기" onClick={closeEditor}>×</button></header><form onSubmit={handleSave}>{cellError && <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><p>{cellError}</p></div>}<label className="field">새 값<input ref={editorRef} name="value" aria-invalid={Boolean(cellError)} defaultValue={selectedCell.column.values[selectedCell.rowIndex] === null ? "" : String(selectedCell.column.values[selectedCell.rowIndex])} /><small>빈 값으로 저장하면 결측값이 됩니다. 열 타입은 {dataTypeLabel(selectedCell.column.data_type)}입니다.</small></label><Button type="submit" variant="primary" loading={busy} icon={<Save />}>새 revision으로 저장</Button></form><p className="method-note"><Pencil aria-hidden="true" /> 현재 revision은 변경하지 않고 부모 digest가 연결된 새 revision을 생성합니다.</p></aside></>}
  </div>;
}
