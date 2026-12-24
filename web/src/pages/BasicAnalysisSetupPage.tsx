import { AlertTriangle, ArrowLeft, Plus, Play, Trash2 } from "lucide-react";
import { type FormEvent, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createBestSubsetsOlsRun, createDescriptiveStatisticsRun, createInteractionOlsRun, createJarqueBeraNormalityRun, createLinearOlsRun, createLogisticRegressionRun, createNegativeBinomialRegressionRun, createOlsValidationRun, createPoissonRegressionRun, createPolynomialOlsRun, createRegularizedLinearRun, createStepwiseOlsRun } from "../api";
import { Button } from "../components/Button";
import { completeNumericRows, numericValues, WorksheetColumnPicker } from "../components/WorksheetColumnPicker";
import { demoCapabilityValues, demoRegressionRows, lines } from "../demoData";
import { useDraftState } from "../useDraftState";

type PredictorInput = { id: number; name: string; values: string };

const numbers = (text: string) => text.split(/[\s,;]+/).filter(Boolean).map(Number);
const id = (prefix: string) => `${prefix}-${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}`;
const initialPredictor = (): PredictorInput => ({ id: 1, name: "온도", values: "180\n185\n190\n195\n200\n205" });
const demoPredictor = (predictorId: number, column: 0 | 1): PredictorInput => ({ id: predictorId, name: column === 0 ? "온도" : "압력", values: lines(demoRegressionRows.map((row) => row[column])) });

export function BasicAnalysisSetupPage() {
  const normality = useLocation().pathname.endsWith("/normality");
  const descriptive = useLocation().pathname.endsWith("/descriptive-statistics");
  const polynomial = useLocation().pathname.endsWith("/polynomial");
  const interaction = useLocation().pathname.endsWith("/interaction");
  const stepwise = useLocation().pathname.endsWith("/stepwise");
  const validation = useLocation().pathname.endsWith("/validation");
  const bestSubsets = useLocation().pathname.endsWith("/best-subsets");
  const regularized = useLocation().pathname.endsWith("/regularized");
  const poisson = useLocation().pathname.endsWith("/poisson");
  const negativeBinomial = useLocation().pathname.endsWith("/negative-binomial");
  const logistic = useLocation().pathname.endsWith("/logistic");
  const navigate = useNavigate();
  const [runId, setRunId] = useState(id(normality ? "normality" : descriptive ? "descriptive" : logistic ? "logistic" : negativeBinomial ? "negative-binomial" : poisson ? "poisson" : polynomial ? "polynomial" : interaction ? "interaction" : stepwise ? "stepwise" : validation ? "validation" : bestSubsets ? "best-subsets" : regularized ? "regularized" : "regression"));
  // Linear-family models start from the 30-row demo process data; count and binary models keep their small valid examples.
  const linearFamily = !logistic && !poisson && !negativeBinomial && !normality && !descriptive;
  const [values, setValues] = useDraftState("values", logistic ? "0\n1\n0\n1\n1\n0\n1\n0" : poisson || negativeBinomial ? "1\n2\n3\n5\n8\n13" : descriptive || normality ? lines(demoCapabilityValues) : lines(demoRegressionRows.map((row) => row[2])));
  const [responseName, setResponseName] = useDraftState("responseName", linearFamily ? "강도" : "수율");
  const [predictors, setPredictors] = useDraftState<PredictorInput[]>("predictors", () => linearFamily ? (interaction || stepwise || validation || bestSubsets || regularized ? [demoPredictor(1, 0), demoPredictor(2, 1)] : [demoPredictor(1, 0)]) : [initialPredictor()]);
  const [alpha, setAlpha] = useDraftState("alpha", "0.05");
  const [regularizationMethod, setRegularizationMethod] = useDraftState<"ridge" | "lasso" | "elastic_net">("regularizationMethod", "elastic_net");
  const [degree, setDegree] = useDraftState<2 | 3>("degree", 2);
  const [selectionMethod, setSelectionMethod] = useDraftState<"forward" | "backward" | "stepwise">("selectionMethod", "stepwise");
  const [selectionCriterion, setSelectionCriterion] = useDraftState<"aicc" | "bic">("selectionCriterion", "aicc");
  const [includeInteractions, setIncludeInteractions] = useDraftState("includeInteractions", false);
  const [validationMethod, setValidationMethod] = useDraftState<"k_fold" | "holdout">("validationMethod", "k_fold");
  const [validationFolds, setValidationFolds] = useDraftState("validationFolds", 5);
  const plainLinear = linearFamily && !polynomial && !interaction && !stepwise && !validation && !bestSubsets && !regularized;
  const [predictionText, setPredictionText] = useDraftState("predictionText", "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const valuesRef = useRef<HTMLTextAreaElement>(null);
  const parsed = useMemo(() => numbers(values), [values]);
  const predictorColumns = useMemo(() => predictors.map((predictor) => ({ ...predictor, parsed: numbers(predictor.values) })), [predictors]);
  const includesTwoFactorInteractions = interaction || (stepwise && includeInteractions);
  const expandedTermCount = includesTwoFactorInteractions ? predictorColumns.length + (predictorColumns.length * (predictorColumns.length - 1)) / 2 : predictorColumns.length * (polynomial ? degree : 1);
  const maximumPredictors = includesTwoFactorInteractions ? 5 : Math.floor(20 / (polynomial ? degree : 1));

  function updatePredictor(predictorId: number, field: "name" | "values", value: string) {
    setPredictors((current) => current.map((predictor) => predictor.id === predictorId ? { ...predictor, [field]: value } : predictor));
  }

  function addPredictor() {
    setPredictors((current) => [...current, { id: Math.max(0, ...current.map((predictor) => predictor.id)) + 1, name: `설명변수 ${current.length + 1}`, values: "" }]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const alphaValue = Number(alpha);
    if (parsed.length < (descriptive ? 2 : logistic || poisson || negativeBinomial ? 4 : 3) || parsed.some((value) => !Number.isFinite(value)) || (logistic && parsed.some((value) => value !== 0 && value !== 1)) || ((poisson || negativeBinomial) && parsed.some((value) => value < 0 || !Number.isInteger(value))) || !Number.isFinite(alphaValue) || !(alphaValue >= 0.001 && alphaValue <= 0.5)) {
      setError(poisson || negativeBinomial ? "건수 회귀에는 0 이상 정수인 건수 4개 이상과 0.001~0.5 사이의 유의수준을 입력하세요." : "유한한 숫자 3개 이상과 0.001~0.5 사이의 유의수준을 입력하세요.");
      valuesRef.current?.focus();
      return;
    }
    const names = predictorColumns.map((predictor) => predictor.name.trim());
    const uniqueNames = new Set(names.map((name) => name.toLocaleLowerCase("ko-KR")));
    if (!normality && !descriptive && (names.some((name) => !name) || uniqueNames.size !== names.length || predictorColumns.some((predictor) => predictor.parsed.length !== parsed.length || predictor.parsed.some((value) => !Number.isFinite(value))))) {
      setError("설명변수 이름은 서로 달라야 하며, 모든 X 값은 응답값과 같은 개수의 유한한 숫자여야 합니다.");
      return;
    }
    if (interaction && predictorColumns.length < 2) {
      setError("교호작용 회귀는 결합 효과를 추정할 서로 다른 설명변수 2개 이상이 필요합니다.");
      return;
    }
    if (!normality && !descriptive && parsed.length <= expandedTermCount + 1) {
      setError("회귀는 절편과 설명변수 항을 추정한 뒤에도 최소 1개의 잔차 자유도가 필요합니다. 관측값을 늘리거나 설명변수 또는 차수를 줄이세요.");
      return;
    }
    const predictionLines = plainLinear ? predictionText.split("\n").map((line) => line.trim()).filter(Boolean) : [];
    const predictionRows = predictionLines.map(numbers);
    if (predictionRows.length > 20 || predictionRows.some((row) => row.length !== predictorColumns.length || row.some((value) => !Number.isFinite(value)))) {
      setError(`예측할 X 값은 한 줄에 설명변수 ${predictorColumns.length}개 값을 순서대로, 최대 20줄까지 입력하세요.`);
      return;
    }
    setError("");
    setLoading(true);
    try {
      if (normality) {
        await createJarqueBeraNormalityRun({ run_id: runId, values: parsed, alpha: alphaValue });
      } else if (descriptive) {
        await createDescriptiveStatisticsRun({ run_id: runId, values: parsed, variable_name: responseName.trim() || "Measurement", alpha: alphaValue });
      } else {
        const payload = {
          run_id: runId,
          response: parsed,
          predictors: Object.fromEntries(predictorColumns.map((predictor) => [predictor.name.trim(), predictor.parsed])),
          response_name: responseName.trim() || "Response",
          alpha: alphaValue,
        }; if (logistic) await createLogisticRegressionRun(payload); else if (negativeBinomial) await createNegativeBinomialRegressionRun(payload); else if (poisson) await createPoissonRegressionRun(payload); else if (polynomial) await createPolynomialOlsRun({ ...payload, degree }); else if (interaction) await createInteractionOlsRun(payload); else if (stepwise) await createStepwiseOlsRun({ ...payload, interaction_terms: includeInteractions, method: selectionMethod, criterion: selectionCriterion, alpha_enter: alphaValue, alpha_remove: 0.1 }); else if (validation) await createOlsValidationRun({ ...payload, method: validationMethod, folds: validationFolds, holdout_fraction: 0.2 }); else if (bestSubsets) await createBestSubsetsOlsRun({ ...payload, top_models_per_size: 1 }); else if (regularized) await createRegularizedLinearRun({ ...payload, method: regularizationMethod, folds: validationFolds }); else await createLinearOlsRun(predictionRows.length ? { ...payload, prediction_points: predictionRows.map((row) => Object.fromEntries(names.map((name, index) => [name, row[index]]))) } : payload);
      }
      navigate(`/runs/${runId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "분석을 실행하지 못했습니다.");
      valuesRef.current?.focus();
    } finally {
      setLoading(false);
    }
  }

  const title = normality ? "정규성 검정 설정" : descriptive ? "기초통계 설정" : logistic ? "로지스틱 회귀 설정" : negativeBinomial ? "음이항 회귀 설정" : poisson ? "Poisson 회귀 설정" : polynomial ? "다항회귀 분석 설정" : interaction ? "교호작용 회귀 분석 설정" : stepwise ? "단계선택 회귀 설정" : validation ? "회귀 모형 검증 설정" : bestSubsets ? "최적 부분집합 회귀 설정" : regularized ? "정규화 회귀 설정" : "선형회귀 분석 설정";
  return <div className="page form-page" data-density="comfortable">
    <Link className="back-link" to="/analyses"><ArrowLeft aria-hidden="true" /> 분석 선택</Link>
    <section className="page-heading"><div><span className="eyebrow">통계 분석</span><h1>{title}</h1><p>{normality ? "Jarque–Bera 검정으로 데이터의 정규성 가정을 점검합니다." : descriptive ? "연속형 데이터의 중심·산포·분포 형태와 평균의 신뢰구간을 요약합니다." : logistic ? "0/1 결과(Y)의 발생확률과 오즈비를 추정합니다." : negativeBinomial ? "과산포가 있는 0 이상 정수 건수(Y)의 발생률을 NB2 분산모형으로 추정합니다." : poisson ? "불량·고장처럼 0 이상 정수로 기록된 건수(Y)의 발생률을 log-link Poisson 모형으로 추정합니다." : polynomial ? "연속형 결과(Y)의 곡선 관계를 2차 또는 3차 다항 OLS로 추정합니다." : interaction ? "연속형 결과(Y)에서 두 X의 결합 효과를 모든 2요인 교호작용 OLS로 추정합니다." : stepwise ? "후보 X에서 정보기준 또는 유의수준으로 항을 탐색합니다. 결과는 확인 실험 전의 후보 모형입니다." : validation ? "학습에 사용하지 않은 행으로 RMSE·MAE·예측 R²를 계산합니다. 시간 순서가 중요하면 홀드아웃을 사용하세요." : "연속형 결과(Y)와 하나 이상의 설명변수(X) 관계를 OLS로 추정합니다."}</p></div></section>
    {error && <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><div><strong>입력을 확인하세요</strong><p>{error}</p></div></div>}
    <form className="analysis-form" onSubmit={submit}>
      <section className="form-panel"><header><span className="step-index">01</span><div><h2>분석 실행 정보</h2><p>분석 실행은 입력값과 엔진 버전을 고정해 보존합니다.</p></div></header><div className="inline-fields"><label className="field"><span>Run ID</span><input value={runId} onChange={(event) => setRunId(event.target.value)} required pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,127}" /></label><label className="field"><span>유의수준 α</span><input type="number" step="0.001" min="0.001" max="0.5" value={alpha} onChange={(event) => setAlpha(event.target.value)} /></label>{polynomial && <label className="field"><span>다항 차수</span><select value={degree} onChange={(event) => setDegree(Number(event.target.value) as 2 | 3)}><option value={2}>2차</option><option value={3}>3차</option></select><small>상호작용 항은 포함하지 않습니다.</small></label>}{stepwise && <><label className="field"><span>선택 방식</span><select value={selectionMethod} onChange={(event) => setSelectionMethod(event.target.value as "forward" | "backward" | "stepwise")}><option value="stepwise">단계선택 (진입·제거)</option><option value="forward">전진 선택</option><option value="backward">후진 제거</option></select></label><label className="field"><span>비교 기준</span><select value={selectionCriterion} onChange={(event) => setSelectionCriterion(event.target.value as "aicc" | "bic")}><option value="aicc">AICc</option><option value="bic">BIC</option></select></label><label className="field"><span>후보 항</span><span><input type="checkbox" aria-label="2요인 교호작용 후보 포함" checked={includeInteractions} onChange={(event) => setIncludeInteractions(event.target.checked)} /> 2요인 교호작용 후보 포함</span><small>교호작용이 선택되면 하위 주효과를 함께 유지합니다.</small></label></>}{!normality && <label className="field"><span>응답변수 이름</span><input value={responseName} onChange={(event) => setResponseName(event.target.value)} required /></label>}</div></section>
      {(validation || regularized) && <section className="form-panel"><header><span className="step-index">01A</span><div><h2>{regularized ? "정규화와 검증" : "검증 방법"}</h2><p>{regularized ? "모든 설명변수는 각 학습 폴드에서 표준화되며, λ 후보 중 검증 RMSE가 가장 낮은 값을 선택합니다." : "기본 k-fold는 행 순서대로 균등 분할합니다. 시간 순서가 있는 공정 데이터는 마지막 20%를 홀드아웃으로 검증하세요."}</p></div></header><div className="inline-fields">{regularized && <label className="field"><span>정규화 방식</span><select value={regularizationMethod} onChange={(event) => setRegularizationMethod(event.target.value as "ridge" | "lasso" | "elastic_net")}><option value="elastic_net">Elastic Net</option><option value="ridge">Ridge</option><option value="lasso">Lasso</option></select></label>}{validation && <label className="field"><span>검증 방식</span><select value={validationMethod} onChange={(event) => setValidationMethod(event.target.value as "k_fold" | "holdout")}><option value="k_fold">k-fold 교차검증</option><option value="holdout">마지막 20% 홀드아웃</option></select></label>}{(regularized || validationMethod === "k_fold") && <label className="field"><span>분할 수 k</span><select value={validationFolds} onChange={(event) => setValidationFolds(Number(event.target.value))}><option value={3}>3</option><option value={5}>5</option><option value={10}>10</option></select></label>}</div></section>}
      <section className="form-panel"><header><span className="step-index">02</span><div><h2>{normality ? "검정할 측정값" : descriptive ? "요약할 측정값" : "응답변수(Y)"}</h2><p>줄바꿈·쉼표·공백으로 구분한 숫자를 입력합니다. 결측값을 0으로 대체하지 않습니다.</p></div></header>{normality || descriptive ? <WorksheetColumnPicker slots={[{ key: "value", label: "측정값 열", numeric: true }]} onApply={(picked) => { const loaded = numericValues(picked.value); setValues(lines(loaded)); return `${picked.value?.name} 열에서 ${loaded.length}개 값을 불러왔습니다.`; }} /> : <WorksheetColumnPicker slots={[{ key: "y", label: "응답(Y) 열", numeric: true }, { key: "x1", label: "X1 열", numeric: true }, { key: "x2", label: "X2 열", numeric: true, optional: true }]} onApply={(picked) => { const columns = [picked.y, picked.x1, ...(picked.x2 ? [picked.x2] : [])]; const loaded = completeNumericRows(columns); setResponseName(picked.y?.name ?? "응답"); setValues(lines(loaded.map((row) => row[0]))); setPredictors(columns.slice(1).map((column, index) => ({ id: index + 1, name: column?.name ?? `X${index + 1}`, values: lines(loaded.map((row) => row[index + 1])) }))); return `모든 열이 숫자인 ${loaded.length}개 행을 불러왔습니다.`; }} />}<label className="field"><span>{normality || descriptive ? "측정값 *" : "응답값(Y) *"}</span><textarea ref={valuesRef} rows={8} value={values} onChange={(event) => setValues(event.target.value)} /><small>{parsed.filter(Number.isFinite).length}개 값 인식됨</small></label></section>
      {!normality && !descriptive && <section className="form-panel"><header><span className="step-index">03</span><div><h2>설명변수(X)</h2><p>각 X는 응답값과 같은 행 순서·개수로 입력합니다. {polynomial ? `차수 ${degree}에서는 최대 ${Math.floor(20 / degree)}개 X(확장 항 최대 20개)를 사용할 수 있습니다.` : includesTwoFactorInteractions ? "주효과와 모든 2요인 교호작용을 합쳐 최대 20항이며, 2~5개 X를 사용할 수 있습니다." : "엔진은 최대 20개 변수를 지원합니다."}</p></div></header>{predictorColumns.map((predictor, index) => <div className="form-panel" key={predictor.id}><header><h3>설명변수 {index + 1}</h3>{predictors.length > (interaction ? 2 : 1) && <Button type="button" variant="ghost" onClick={() => setPredictors((current) => current.filter((item) => item.id !== predictor.id))} icon={<Trash2 aria-hidden="true" />}>삭제</Button>}</header><div className="inline-fields"><label className="field"><span>설명변수 이름</span><input value={predictor.name} onChange={(event) => updatePredictor(predictor.id, "name", event.target.value)} required /></label></div><label className="field"><span>{predictor.name.trim() || `설명변수 ${index + 1}`} 값(X) *</span><textarea rows={8} value={predictor.values} onChange={(event) => updatePredictor(predictor.id, "values", event.target.value)} /><small>{predictor.parsed.filter(Number.isFinite).length}개 값 인식됨 · 응답값 {parsed.length}개 필요</small></label></div>)}<div className="form-actions">{predictors.length < maximumPredictors && <Button type="button" variant="secondary" onClick={addPredictor} icon={<Plus aria-hidden="true" />}>설명변수 추가</Button>}</div></section>}
      {plainLinear && <section className="form-panel"><header><span className="step-index">04</span><div><h2>예측할 X 값 (선택)</h2><p>새 조건에서의 예측값과 신뢰구간·예측구간을 함께 계산합니다. 한 줄에 설명변수 순서({predictorColumns.map((predictor) => predictor.name.trim() || "X").join(", ")})대로 값을 쉼표로 구분해 넣습니다.</p></div></header><label className="field"><span>예측 조건</span><textarea rows={3} value={predictionText} placeholder={predictorColumns.map(() => "값").join(", ")} onChange={(event) => setPredictionText(event.target.value)} /><small>비워 두면 예측을 계산하지 않습니다 · 최대 20줄</small></label></section>}
      <aside className="method-note"><strong>해석 전 확인</strong><p>{normality ? "Jarque–Bera는 점근 카이제곱 근사를 사용합니다. 작은 표본에서는 결과를 단독 확정 근거로 사용하지 마세요." : descriptive ? "기초통계는 입력 자료를 요약합니다. 공정 안정성, 정규성 또는 원인 관계를 증명하지 않으므로 목적에 맞는 관리도·정규성 검정·가설검정을 이어서 사용하세요." : polynomial ? "다항 항은 관측된 X 범위의 곡률을 근사합니다. 범위 밖 예측, 상호작용, 자동 변수선택은 제공하지 않으므로 잔차·공정 제약·확인 실험을 함께 검토하세요." : interaction ? "교호작용은 한 X의 효과가 다른 X 수준에 따라 달라질 때만 해석합니다. 주효과와 교호작용을 함께 검토하고, 조합별 관측 수·잔차·확인 실험을 확인하세요." : stepwise ? "자동 선택은 탐색을 돕지만 인과관계를 확정하지 않습니다. 선택 이력·공선성·영향 관측치·독립 검증을 확인하고 공정 제약을 반영한 확인 실험을 수행하세요." : logistic ? "로지스틱 회귀는 독립 관측과 이진 결과 코딩을 전제로 합니다. 분류 정확도만으로 운영 기준을 확정하지 마세요." : poisson ? "Poisson 회귀는 독립 관측과 조건부 평균·분산의 동등성을 가정합니다. 과산포 또는 영과다가 의심되면 이 결과만으로 공정 설정을 확정하지 말고 잔차·시간 의존성·대체 모형을 검토하세요." : "OLS는 독립성·선형성·등분산성과 잔차 검토가 필요합니다. 유의성만으로 운영 설정을 확정하지 말고 공정 제약과 확인 실험을 함께 검토하세요."}</p></aside>
      <div className="form-actions"><Button type="submit" variant="primary" loading={loading} icon={<Play />}>{normality ? "정규성 검정 실행" : descriptive ? "기초통계 실행" : logistic ? "로지스틱 회귀 실행" : negativeBinomial ? "음이항 회귀 실행" : poisson ? "Poisson 회귀 실행" : polynomial ? "다항회귀 분석 실행" : interaction ? "교호작용 회귀 분석 실행" : stepwise ? "단계선택 회귀 실행" : validation ? "회귀 모형 검증 실행" : bestSubsets ? "최적 부분집합 비교 실행" : "선형회귀 분석 실행"}</Button></div>
    </form>
  </div>;
}
