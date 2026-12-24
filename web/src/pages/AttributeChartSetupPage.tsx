import { AlertTriangle, ArrowLeft, Play } from "lucide-react";
import { FormEvent, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createAttributeChartRun } from "../api";
import { Button } from "../components/Button";
import { completeNumericRows, WorksheetColumnPicker } from "../components/WorksheetColumnPicker";
import { demoAttributeCounts, demoAttributeSizes, lines } from "../demoData";
import { useDraftState } from "../useDraftState";

type AttributeChartKind = "p" | "np" | "c" | "u" | "p_prime" | "u_prime";

function defaultRunId(chart: AttributeChartKind) {
  const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  return `${chart}-chart-${timestamp}`;
}

function parseValues(text: string) {
  return text.split(/[\s,;]+/).filter(Boolean).map(Number);
}

export function AttributeChartSetupPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedChart = searchParams.get("chart");
  const chart: AttributeChartKind = requestedChart === "np" || requestedChart === "c" || requestedChart === "u" || requestedChart === "p_prime" || requestedChart === "u_prime" ? requestedChart : "p";
  const [runId, setRunId] = useState(() => defaultRunId(chart));
  const [nonconforming, setNonconforming] = useDraftState("nonconforming", () => lines(demoAttributeCounts));
  const [sampleSizes, setSampleSizes] = useDraftState("sampleSizes", () => lines(demoAttributeSizes));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const countsRef = useRef<HTMLTextAreaElement>(null);
  const counts = useMemo(() => parseValues(nonconforming), [nonconforming]);
  const sizes = useMemo(() => parseValues(sampleSizes), [sampleSizes]);

  function selectChart(next: AttributeChartKind) {
    setSearchParams({ chart: next });
    setRunId(defaultRunId(next));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalidCounts = counts.some((value) => !Number.isInteger(value) || value < 0);
    const invalidSizes = sizes.some((value) => !Number.isFinite(value) || value <= 0 || ((chart === "p" || chart === "np" || chart === "p_prime") && !Number.isInteger(value)));
    if (counts.length < 2 || counts.length !== sizes.length || invalidCounts || invalidSizes) {
      setError("부적합품 수와 표본 크기를 같은 개수의 0 이상 정수로 입력하세요. 표본 크기는 1 이상이어야 합니다.");
      countsRef.current?.focus();
      return;
    }
    if ((chart === "p" || chart === "np" || chart === "p_prime") && counts.some((count, index) => count > sizes[index])) {
      setError("부적합품 수는 같은 부분군의 표본 크기를 초과할 수 없습니다.");
      countsRef.current?.focus();
      return;
    }
    if ((chart === "np" || chart === "c") && sizes.some((size) => size !== sizes[0])) {
      setError(`${chart} 관리도는 모든 부분군의 검사 기회가 같아야 합니다. 크기가 다르면 ${chart === "np" ? "p" : "u"} 관리도를 선택하세요.`);
      countsRef.current?.focus();
      return;
    }
    setError("");
    setLoading(true);
    try {
      await createAttributeChartRun({
        run_id: runId,
        chart,
        counts,
        opportunities: sizes,
      });
      navigate(`/runs/${runId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "분석을 실행하지 못했습니다.");
      countsRef.current?.focus();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page form-page" data-density="comfortable">
      <Link className="back-link" to="/spc/control-charts?type=attributes"><ArrowLeft aria-hidden="true" /> 관리도 작업공간</Link>
      <section className="page-heading">
        <div><span className="eyebrow">통계적 공정관리(SPC) · 계수형</span><h1>속성 관리도 설정</h1><p>p·np·c·u와 과산포·과소산포를 보정하는 Laney P′·U′를 실행합니다.</p></div>
      </section>
      {error && <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><div><strong>입력을 확인하세요</strong><p>{error}</p></div></div>}
      <form className="analysis-form" onSubmit={submit}>
        <section className="form-panel">
          <header><span className="step-index">01</span><div><h2>관리도 선택</h2><p>부적합품은 p/np, 한 단위에 여러 결점이 가능하면 c/u를 사용합니다.</p></div></header>
          <div className="inline-fields">
            <label className="field"><span>관리도</span><select value={chart} onChange={(event) => selectChart(event.target.value as AttributeChartKind)}><option value="p">p · 부적합률</option><option value="np">np · 부적합품 수</option><option value="c">c · 결점 수</option><option value="u">u · 단위당 결점 수</option><option value="p_prime">Laney P′ · 보정 부적합률</option><option value="u_prime">Laney U′ · 보정 결점률</option></select></label>
            <label className="field"><span>Run ID</span><input value={runId} onChange={(event) => setRunId(event.target.value)} required pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,127}" /></label>
          </div>
        </section>
        <section className="form-panel">
          <header><span className="step-index">02</span><div><h2>부분군 데이터</h2><p>두 열의 같은 행이 하나의 부분군입니다. 시간 순서를 유지하세요.</p></div></header>
          <WorksheetColumnPicker slots={[{ key: "count", label: "개수 열", numeric: true }, { key: "size", label: "표본 크기 열", numeric: true }]} onApply={(picked) => { const loaded = completeNumericRows([picked.count, picked.size]); setNonconforming(lines(loaded.map((row) => row[0]))); setSampleSizes(lines(loaded.map((row) => row[1]))); return `${loaded.length}개 부분군을 불러왔습니다.`; }} />
          <div className="inline-fields">
            <label className="field"><span>{chart === "p" || chart === "np" || chart === "p_prime" ? "부적합품 수" : "결점 수"} *</span><textarea ref={countsRef} rows={9} value={nonconforming} onChange={(event) => setNonconforming(event.target.value)} aria-invalid={Boolean(error)} /><small>{counts.filter(Number.isFinite).length}개 부분군 인식됨</small></label>
            <label className="field"><span>{chart === "p" || chart === "np" || chart === "p_prime" ? "표본 크기" : "검사 단위"} *</span><textarea rows={9} value={sampleSizes} onChange={(event) => setSampleSizes(event.target.value)} /><small>{sizes.filter(Number.isFinite).length}개 검사 기회 인식됨</small></label>
          </div>
        </section>
        <aside className="method-note"><strong>계산 방법</strong><p>p/np는 이항, c/u는 포아송 3σ 근사식을 사용합니다. Laney P′/U′는 시간 순서 z-score의 MRbar/1.128로 Sigma Z를 추정해 과산포·과소산포를 보정합니다.</p></aside>
        <div className="form-actions"><Button type="submit" variant="primary" loading={loading} icon={<Play />}>관리도 실행</Button></div>
      </form>
    </div>
  );
}
