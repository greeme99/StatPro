import { AlertTriangle, ArrowLeft, Check, Play, Sparkles, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createXbarRRun } from "../api";
import { Button } from "../components/Button";
import { subgroupRows, WorksheetColumnPicker } from "../components/WorksheetColumnPicker";
import { demoXbarRSubgroups, rows } from "../demoData";
import { useDraftState } from "../useDraftState";

function defaultRunId() {
  const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  return `xbar-r-${timestamp}`;
}

function parseSubgroups(text: string) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    .map((line) => line.split(/[\s,;]+/).filter(Boolean).map(Number));
}

export function XbarRSetupPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [runId, setRunId] = useState(defaultRunId);
  const [subgroupsText, setSubgroupsText] = useDraftState("subgroupsText", () => rows(demoXbarRSubgroups));
  const [rules, setRules] = useDraftState<"basic" | "nelson">("rules", "basic");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [draftStatus, setDraftStatus] = useState("");
  const showNelsonDraft = searchParams.get("draft") === "nelson";

  function closeDraft() {
    const next = new URLSearchParams(searchParams);
    next.delete("draft");
    setSearchParams(next, { replace: true });
  }

  function applyNelsonDraft() {
    setRules("nelson");
    setDraftStatus("Nelson 규칙을 적용했습니다. 분석 실행 전 입력값과 경보 목적을 다시 확인하세요.");
    closeDraft();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const subgroups = parseSubgroups(subgroupsText);
    const size = subgroups[0]?.length ?? 0;
    if (subgroups.length < 2 || size < 2 || size > 10 || subgroups.some((group) => group.length !== size || group.some((value) => !Number.isFinite(value)))) {
      setError("두 개 이상의 부분군을 입력하고, 각 줄에 같은 개수의 유한 측정값 2–10개를 입력하세요.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await createXbarRRun({ run_id: runId, subgroups, rules });
      navigate(`/runs/${runId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Xbar-R 분석을 실행하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return <div className="page form-page" data-density="comfortable">
    <Link className="back-link" to="/spc/control-charts"><ArrowLeft aria-hidden="true" /> 관리도 작업공간</Link>
    <section className="page-heading"><div><span className="eyebrow">통계적 공정관리(SPC) · 계량형 관리도</span><h1>Xbar-R 관리도</h1><p>소집단의 평균과 범위를 함께 감시합니다. 부분군 크기 2–10에 적합합니다.</p></div></section>
    {showNelsonDraft && <section className="copilot-setting-draft" aria-labelledby="copilot-draft-title">
      <div className="copilot-setting-draft-icon"><Sparkles aria-hidden="true" /></div>
      <div className="copilot-setting-draft-copy">
        <span className="eyebrow">AI 도우미 · 검토 필요</span>
        <h2 id="copilot-draft-title">Copilot 설정 초안</h2>
        <p><strong>제안값:</strong> Nelson 규칙 · Xbar 1–8, R 1–4</p>
        <p>3σ 이탈 외에 연속·추세·교대 패턴을 검토합니다. 경보 수가 늘 수 있으므로 Phase 1 탐색 목적과 조사 절차를 확인하세요.</p>
        <p className="copilot-setting-draft-warning">아직 분석 설정에 적용되지 않았습니다.</p>
      </div>
      <div className="copilot-setting-draft-actions">
        <Button type="button" variant="ghost" icon={<X />} onClick={closeDraft}>초안 닫기</Button>
        <Button type="button" variant="primary" icon={<Check />} onClick={applyNelsonDraft}>Nelson 규칙 적용</Button>
      </div>
    </section>}
    {draftStatus && <div className="copilot-draft-status" role="status"><Check aria-hidden="true" /><span>{draftStatus}</span></div>}
    {error && <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><div><strong>입력을 확인하세요</strong><p>{error}</p></div></div>}
    <form className="analysis-form" onSubmit={submit}>
      <section className="form-panel"><header><span className="step-index">01</span><div><h2>실행 식별자</h2><p>변경되지 않는 분석 실행 기록 ID를 지정합니다.</p></div></header><label className="field"><span>Run ID</span><input value={runId} onChange={(event) => setRunId(event.target.value)} required pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,127}" /></label></section>
      <section className="form-panel"><header><span className="step-index">02</span><div><h2>합리적 부분군</h2><p>한 줄이 한 부분군입니다. 모든 부분군은 같은 크기여야 하며, 크기는 2–10입니다.</p></div></header><WorksheetColumnPicker slots={[{ key: "value", label: "측정값 열", numeric: true }, { key: "subgroup", label: "부분군 열 (없으면 5개씩)", optional: true }]} onApply={(picked) => { const loaded = subgroupRows(picked.value, picked.subgroup, 5); setSubgroupsText(rows(loaded)); return `${loaded.length}개 부분군을 불러왔습니다. 크기가 다른 부분군이 있으면 실행 전에 정리하세요.`; }} /><label className="field"><span>부분군 측정값</span><textarea rows={10} value={subgroupsText} onChange={(event) => setSubgroupsText(event.target.value)} required /></label></section>
      <section className="form-panel"><header><span className="step-index">03</span><div><h2>특별원인 규칙</h2><p>Basic은 3σ 한계만, Nelson은 Xbar 1–8과 R 1–4를 평가합니다.</p></div></header><label className="field"><span>규칙 세트</span><select value={rules} onChange={(event) => setRules(event.target.value as "basic" | "nelson")}><option value="basic">Basic · 3σ</option><option value="nelson">Nelson</option></select></label></section>
      <aside className="method-note"><strong>해석 순서</strong><p>R 관리도의 부분군 내 변동이 안정적인지 먼저 확인한 뒤 Xbar 관리도의 공정 중심을 해석하세요. 신호는 원인 확정이 아니라 조사 후보입니다.</p></aside>
      <div className="form-actions"><Button type="submit" variant="primary" loading={loading} icon={<Play />}>Xbar-R 실행</Button></div>
    </form>
  </div>;
}
