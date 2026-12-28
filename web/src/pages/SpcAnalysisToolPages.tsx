import { ArrowLeft, ArrowRight, BarChart3, Layers3, ScatterChart } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { HistogramChart } from "../components/HistogramChart";
import { completeNumericRows, groupedValues, numericValues, WorksheetColumnPicker } from "../components/WorksheetColumnPicker";
import { demoAnovaGroups, demoCapabilityValues, demoRegressionRows, lines } from "../demoData";
import { format, linearFit, summarize } from "../stats";
import { useDraftState } from "../useDraftState";

const numbers = (text: string) => text.split(/[\s,;]+/).filter(Boolean).map(Number).filter(Number.isFinite);
const optionalNumber = (text: string) => (text.trim() === "" ? null : Number(text));

function ToolHeader({ icon: Icon, title, english, purpose }: { icon: typeof BarChart3; title: string; english: string; purpose: string }) {
  return <>
    <Link className="back-link" to="/spc"><ArrowLeft aria-hidden="true" /> SPC 작업공간</Link>
    <section className="spc-tool-hero"><span className="preview-icon"><Icon aria-hidden="true" /></span><div><span className="eyebrow">SPC 품질 도구</span><h1>{title} ({english})</h1><p>{purpose}</p></div></section>
  </>;
}

function SummaryTable({ rows }: { rows: Array<{ name: string; values: number[] }> }) {
  return <div className="table-scroll"><table><thead><tr><th scope="col">구분</th><th scope="col">n</th><th scope="col">평균</th><th scope="col">표준편차</th><th scope="col">최솟값</th><th scope="col">중앙값</th><th scope="col">최댓값</th></tr></thead><tbody>{rows.map(({ name, values }) => {
    const summary = summarize(values);
    return <tr key={name}><th scope="row">{name}</th><td>{summary?.n ?? 0}</td><td>{summary ? format(summary.mean) : "—"}</td><td>{summary ? format(summary.sd) : "—"}</td><td>{summary ? format(summary.min) : "—"}</td><td>{summary ? format(summary.median) : "—"}</td><td>{summary ? format(summary.max) : "—"}</td></tr>;
  })}</tbody></table></div>;
}

export function HistogramToolPage() {
  const [valuesText, setValuesText] = useDraftState("valuesText", () => lines(demoCapabilityValues));
  const [lsl, setLsl] = useDraftState("lsl", "95");
  const [usl, setUsl] = useDraftState("usl", "105");
  const [target, setTarget] = useDraftState("target", "100");
  const [bins, setBins] = useDraftState("bins", "");
  const values = useMemo(() => numbers(valuesText), [valuesText]);
  const summary = summarize(values);
  const lower = optionalNumber(lsl);
  const upper = optionalNumber(usl);
  const outside = values.filter((value) => (lower !== null && value < lower) || (upper !== null && value > upper)).length;
  return <div className="page spc-tool-workspace" data-density="comfortable">
    <ToolHeader icon={BarChart3} title="히스토그램" english="Histogram" purpose="측정값의 분포, 중심, 산포와 규격 위치를 한눈에 확인합니다." />
    <section className="form-panel">
      <WorksheetColumnPicker slots={[{ key: "value", label: "측정값 열", numeric: true }]} onApply={(picked) => { const loaded = numericValues(picked.value); setValuesText(lines(loaded)); return `${picked.value?.name} 열에서 ${loaded.length}개 값을 불러왔습니다.`; }} />
      <div className="inline-fields">
        <label className="field"><span>측정값</span><textarea rows={6} value={valuesText} onChange={(event) => setValuesText(event.target.value)} /><small>{values.length}개 값 인식</small></label>
        <label className="field"><span>LSL (하한 규격)</span><input type="number" value={lsl} onChange={(event) => setLsl(event.target.value)} /></label>
        <label className="field"><span>USL (상한 규격)</span><input type="number" value={usl} onChange={(event) => setUsl(event.target.value)} /></label>
        <label className="field"><span>목표값</span><input type="number" value={target} onChange={(event) => setTarget(event.target.value)} /></label>
        <label className="field"><span>구간 수</span><input type="number" min="1" max="50" value={bins} placeholder="자동" onChange={(event) => setBins(event.target.value)} /><small>비우면 Sturges 규칙으로 정합니다.</small></label>
      </div>
    </section>
    {summary ? <section className="panel table-panel"><header className="panel-heading"><div><span className="eyebrow">분포 확인</span><h2>측정값 분포</h2></div><span>규격 밖 {outside}개</span></header>
      <HistogramChart values={values} binCount={bins ? Number(bins) : undefined} label="측정값 히스토그램" markers={[{ label: "LSL", value: lower, tone: "limit" }, { label: "USL", value: upper, tone: "limit" }, { label: "목표", value: optionalNumber(target), tone: "target" }, { label: "평균", value: summary.mean, tone: "center" }]} />
      <SummaryTable rows={[{ name: "전체", values }]} />
      <p className="supporting-copy">분포가 한쪽으로 치우치거나 봉우리가 여러 개면 계층화로 원인을 나눠 보세요. 규격 대비 능력 지수는 공정능력 분석에서 계산합니다.</p>
    </section> : <p className="supporting-copy">숫자를 입력하면 분포를 그립니다.</p>}
    <section className="tool-next-actions"><article><BarChart3 aria-hidden="true" /><div><h2>공정능력 분석으로 이어가기</h2><p>같은 데이터와 규격으로 Cp·Cpk를 계산합니다.</p><Link className="text-link" to="/analyses/capability">공정능력 분석 열기 <ArrowRight aria-hidden="true" /></Link></div></article></section>
  </div>;
}

type Group = { name: string; values: string };
const STRIP_WIDTH = 640;

export function StratificationToolPage() {
  const [groups, setGroups] = useDraftState<Group[]>("groups", () => demoAnovaGroups.map((group) => ({ name: group.name, values: lines(group.values) })));
  const parsed = groups.map((group) => ({ name: group.name.trim() || "이름 없음", values: numbers(group.values) })).filter((group) => group.values.length > 0);
  const all = parsed.flatMap((group) => group.values);
  const low = Math.min(...all);
  const high = Math.max(...all);
  const x = (value: number) => 140 + ((value - low) / (high - low || 1)) * (STRIP_WIDTH - 170);
  const rowHeight = 44;
  return <div className="page spc-tool-workspace" data-density="comfortable">
    <ToolHeader icon={Layers3} title="계층화" english="Stratification" purpose="설비·작업자·로트처럼 조건별로 데이터를 나눠 숨은 차이를 찾습니다." />
    <section className="form-panel">
      <WorksheetColumnPicker slots={[{ key: "value", label: "측정값 열", numeric: true }, { key: "group", label: "층별 기준 열" }]} onApply={(picked) => { const split = groupedValues(picked.value, picked.group); setGroups([...split].map(([name, values]) => ({ name, values: lines(values) }))); return `${picked.group?.name} 기준으로 ${split.size}개 층으로 나눴습니다.`; }} />
      <div className="inline-fields">{groups.map((group, index) => <label className="field" key={index}><span>{group.name || `층 ${index + 1}`} 값</span><textarea rows={5} value={group.values} onChange={(event) => setGroups((current) => current.map((item, candidate) => candidate === index ? { ...item, values: event.target.value } : item))} /></label>)}</div>
    </section>
    {parsed.length > 0 && <section className="panel table-panel"><header className="panel-heading"><div><span className="eyebrow">층별 비교</span><h2>층별 분포</h2></div><span>{parsed.length}개 층 · {all.length}개 값</span></header>
      <figure className="strata-chart"><svg viewBox={`0 0 ${STRIP_WIDTH} ${parsed.length * rowHeight + 40}`} role="img" aria-label={`층별 점 그림. ${parsed.map((group) => `${group.name} 평균 ${format(summarize(group.values)?.mean ?? 0)}`).join(", ")}`}>
        {parsed.map((group, row) => { const summary = summarize(group.values)!; const cy = 24 + row * rowHeight; return <g key={group.name}>
          <text x={128} y={cy + 4} textAnchor="end" fontSize="13" fill="var(--color-text-primary)">{group.name}</text>
          <line x1={x(summary.q1)} x2={x(summary.q3)} y1={cy} y2={cy} stroke="var(--color-border-strong)" strokeWidth={10} strokeLinecap="round" />
          {group.values.map((value, index) => <circle key={index} cx={x(value)} cy={cy + ((index % 3) - 1) * 5} r={3.5} fill="var(--color-fill-brand)" opacity={0.75} />)}
          <line x1={x(summary.mean)} x2={x(summary.mean)} y1={cy - 12} y2={cy + 12} stroke="var(--color-status-danger)" strokeWidth={2} />
        </g>; })}
        <text x={x(low)} y={parsed.length * rowHeight + 30} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">{format(low)}</text>
        <text x={x(high)} y={parsed.length * rowHeight + 30} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">{format(high)}</text>
      </svg><figcaption className="supporting-copy">점은 개별 값, 회색 막대는 사분위 범위(Q1–Q3), 빨간 선은 평균입니다.</figcaption></figure>
      <SummaryTable rows={parsed} />
    </section>}
    <section className="tool-next-actions"><article><Layers3 aria-hidden="true" /><div><h2>차이를 통계적으로 확인하기</h2><p>층 사이 평균 차이가 우연인지 일원 분산분석으로 검정합니다.</p><Link className="text-link" to="/analyses/hypothesis/one-way-anova">일원 분산분석 열기 <ArrowRight aria-hidden="true" /></Link></div></article></section>
  </div>;
}

const SCATTER = { width: 640, height: 320, left: 56, right: 16, top: 16, bottom: 44 };

export function ScatterToolPage() {
  const [xName, setXName] = useDraftState("xName", "온도");
  const [yName, setYName] = useDraftState("yName", "강도");
  const [xText, setXText] = useDraftState("xText", () => lines(demoRegressionRows.map((row) => row[0])));
  const [yText, setYText] = useDraftState("yText", () => lines(demoRegressionRows.map((row) => row[2])));
  const xs = numbers(xText);
  const ys = numbers(yText);
  const n = Math.min(xs.length, ys.length);
  const points = Array.from({ length: n }, (_, index) => [xs[index], ys[index]] as const);
  const fit = linearFit(xs.slice(0, n), ys.slice(0, n));
  const [minX, maxX] = [Math.min(...xs.slice(0, n)), Math.max(...xs.slice(0, n))];
  const [minY, maxY] = [Math.min(...ys.slice(0, n)), Math.max(...ys.slice(0, n))];
  const px = (value: number) => SCATTER.left + ((value - minX) / (maxX - minX || 1)) * (SCATTER.width - SCATTER.left - SCATTER.right);
  const py = (value: number) => SCATTER.top + (1 - (value - minY) / (maxY - minY || 1)) * (SCATTER.height - SCATTER.top - SCATTER.bottom);
  const strength = fit ? (Math.abs(fit.r) >= 0.7 ? "강한" : Math.abs(fit.r) >= 0.4 ? "중간 정도의" : "약한") : "";
  return <div className="page spc-tool-workspace" data-density="comfortable">
    <ToolHeader icon={ScatterChart} title="산점도" english="Scatter Diagram" purpose="두 변수의 방향·강도·형태를 그려 관계 가설을 점검합니다." />
    <section className="form-panel">
      <WorksheetColumnPicker slots={[{ key: "x", label: "X 열 (원인 후보)", numeric: true }, { key: "y", label: "Y 열 (결과 특성)", numeric: true }]} onApply={(picked) => { const rows = completeNumericRows([picked.x, picked.y]); setXName(picked.x?.name ?? "X"); setYName(picked.y?.name ?? "Y"); setXText(lines(rows.map((row) => row[0]))); setYText(lines(rows.map((row) => row[1]))); return `두 열이 모두 숫자인 ${rows.length}개 행을 불러왔습니다.`; }} />
      <div className="inline-fields">
        <label className="field"><span>X 이름</span><input value={xName} onChange={(event) => setXName(event.target.value)} /></label>
        <label className="field"><span>Y 이름</span><input value={yName} onChange={(event) => setYName(event.target.value)} /></label>
        <label className="field"><span>{xName || "X"} 값</span><textarea rows={6} value={xText} onChange={(event) => setXText(event.target.value)} /><small>{xs.length}개</small></label>
        <label className="field"><span>{yName || "Y"} 값</span><textarea rows={6} value={yText} onChange={(event) => setYText(event.target.value)} /><small>{ys.length}개{xs.length !== ys.length ? " · 개수가 달라 짧은 쪽에 맞춥니다" : ""}</small></label>
      </div>
    </section>
    {n >= 2 && <section className="panel table-panel"><header className="panel-heading"><div><span className="eyebrow">관계 확인</span><h2>{xName} – {yName} 산점도</h2></div><span>{n}쌍</span></header>
      <figure className="scatter-tool-chart"><svg viewBox={`0 0 ${SCATTER.width} ${SCATTER.height}`} role="img" aria-label={`${xName}와 ${yName}의 산점도, ${n}쌍${fit ? `, 상관계수 ${format(fit.r)}` : ""}`}>
        <line x1={SCATTER.left} x2={SCATTER.width - SCATTER.right} y1={SCATTER.height - SCATTER.bottom} y2={SCATTER.height - SCATTER.bottom} stroke="var(--color-border-strong)" />
        <line x1={SCATTER.left} x2={SCATTER.left} y1={SCATTER.top} y2={SCATTER.height - SCATTER.bottom} stroke="var(--color-border-strong)" />
        {points.map(([xValue, yValue], index) => <circle key={index} cx={px(xValue)} cy={py(yValue)} r={4} fill="var(--color-fill-brand)" opacity={0.8}><title>{`${xName} ${format(xValue)}, ${yName} ${format(yValue)}`}</title></circle>)}
        {fit && <line x1={px(minX)} x2={px(maxX)} y1={py(fit.intercept + fit.slope * minX)} y2={py(fit.intercept + fit.slope * maxX)} stroke="var(--color-status-danger)" strokeWidth={2} />}
        <text x={(SCATTER.width + SCATTER.left) / 2} y={SCATTER.height - 8} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">{xName} ({format(minX)} – {format(maxX)})</text>
        <text x={14} y={SCATTER.height / 2} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)" transform={`rotate(-90 14 ${SCATTER.height / 2})`}>{yName}</text>
      </svg></figure>
      {fit && <section className="metric-grid result-metrics"><article className="metric-card"><span>상관계수 r</span><strong>{format(fit.r)}</strong><small>{strength} {fit.r >= 0 ? "양" : "음"}의 관계</small></article><article className="metric-card"><span>결정계수 R²</span><strong>{format(fit.r2)}</strong><small>직선이 설명하는 변동 비율</small></article><article className="metric-card"><span>기울기</span><strong>{format(fit.slope)}</strong><small>{xName} 1 증가당 {yName} 변화</small></article></section>}
      <p className="supporting-copy">상관은 인과를 뜻하지 않습니다. 관계가 보이면 회귀분석이나 실험계획법으로 확인하세요.</p>
    </section>}
    <section className="tool-next-actions"><article><ScatterChart aria-hidden="true" /><div><h2>회귀분석으로 이어가기</h2><p>관계의 크기와 유의성을 회귀모델로 추정합니다.</p><Link className="text-link" to="/analyses/regression/linear">선형회귀 분석 열기 <ArrowRight aria-hidden="true" /></Link></div></article></section>
  </div>;
}
