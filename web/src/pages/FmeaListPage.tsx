import { AlertTriangle, ArrowRight, FilePlus2, FileWarning, ShieldCheck, Sparkles } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createFmeaStudy, listFmeaStudies } from "../api";
import { Button } from "../components/Button";
import { autoSeedDemo, createDemoFmeaStudy, demoFmeaStudyId } from "../demoData";
import type { StoredFmeaStudy } from "../types";

const statusLabels = {
  draft: "작성 중",
  in_review: "검토 중",
  approved: "승인됨",
  archived: "보관됨",
};

export function FmeaListPage() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const analysisRunId = search.get("analysisRunId");
  const inputDigest = search.get("inputDigest");
  const handoffSearch = analysisRunId
    ? `?analysisRunId=${encodeURIComponent(analysisRunId)}${inputDigest ? `&inputDigest=${encodeURIComponent(inputDigest)}` : ""}`
    : "";
  const idRef = useRef<HTMLInputElement>(null);
  const [studies, setStudies] = useState<StoredFmeaStudy[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [demoState, setDemoState] = useState<"idle" | "seeding">("idle");

  useEffect(() => {
    let active = true;
    const load = () => listFmeaStudies().then((page) => { if (active) { setStudies(page.items); setState("ready"); } return page.items.length; });
    load()
      .then(async (count) => {
        // Server storage can be wiped on restart, so an empty list gets the demo PFMEA again.
        if (count > 0 || !autoSeedDemo || !active) return;
        setDemoState("seeding");
        try { await createDemoFmeaStudy(); } finally { if (active) setDemoState("idle"); }
        if (active) await load();
      })
      .catch(() => { if (active) setState((current) => current === "loading" ? "error" : current); });
    return () => { active = false; };
  }, []);

  const demoExists = studies.some(({ study_id }) => study_id === demoFmeaStudyId);

  async function openDemoStudy() {
    if (demoExists) { navigate(`/fmea/${demoFmeaStudyId}`); return; }
    setDemoState("seeding");
    setError("");
    try {
      await createDemoFmeaStudy();
      navigate(`/fmea/${demoFmeaStudyId}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "데모 FMEA를 만들지 못했습니다.");
    } finally { setDemoState("idle"); }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const studyId = String(form.get("study_id") ?? "").trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(studyId)) {
      setError("Study ID는 영문자나 숫자로 시작하고 영문자, 숫자, 점, 밑줄, 하이픈만 사용할 수 있습니다.");
      idRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const created = await createFmeaStudy({
        study_id: studyId,
        name: String(form.get("name") ?? "").trim(),
        study_type: form.get("study_type") === "design" ? "design" : "process",
        standard_version: String(form.get("standard_version") ?? "").trim(),
        actor: String(form.get("actor") ?? "").trim(),
        occurred_at: new Date().toISOString(),
      });
      navigate(`/fmea/${created.study_id}${handoffSearch}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "FMEA Study를 만들지 못했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page fmea-page" data-density="compact">
      <section className="page-heading">
        <div><span className="eyebrow">RISK WORKBENCH</span><h1>FMEA Study</h1><p>고장 모드와 위험평가를 revision 단위로 기록하고 검토 상태를 관리합니다.</p></div>
      </section>

      {analysisRunId && <section className="spc-evidence-note" aria-label="SPC 실행 증거 전달"><ShieldCheck aria-hidden="true" /><div><strong>SPC 실행 증거를 전달받았습니다</strong><p><strong>{analysisRunId}</strong>{inputDigest ? <> · 입력 다이제스트 <span className="digest">{inputDigest}</span></> : null}. 연구를 열거나 만든 다음 <strong>SPC/MSA 결과 연결</strong>에서 이 실행 ID를 선택하면 관리계획서에 저장·재검증됩니다.</p></div></section>}

      {error && <div className="error-banner" role="alert"><AlertTriangle aria-hidden="true" /><p>{error}</p></div>}

      <section className="fmea-list-layout">
        <article className="panel">
          <header className="panel-heading"><div><span className="eyebrow">STUDIES</span><h2>등록된 Study</h2></div><span>{studies.length}개</span></header>
          {state === "loading" && <div className="state-message"><p>FMEA 목록을 불러오는 중입니다.</p></div>}
          {state === "error" && <div className="state-message is-error"><AlertTriangle aria-hidden="true" /><h3>목록을 불러오지 못했습니다</h3><p>로컬 API 연결을 확인하세요.</p></div>}
          {demoState === "seeding" && <div className="state-message" role="status"><Sparkles aria-hidden="true" /><p>데모 PFMEA를 준비하는 중입니다.</p></div>}
          {state === "ready" && demoState !== "seeding" && studies.length === 0 && <div className="state-message"><FileWarning aria-hidden="true" /><h3>아직 FMEA Study가 없습니다</h3><p>오른쪽 양식에서 첫 Study를 만드세요.</p></div>}
          {studies.length > 0 && <div className="table-scroll"><table><thead><tr><th>Study</th><th>Revision</th><th>유형</th><th>상태</th><th>고장 모드</th><th><span className="sr-only">열기</span></th></tr></thead><tbody>{studies.map(({ study }) => <tr key={study.study_id}><td><strong>{study.name}</strong><small className="table-subtitle">{study.study_id}</small></td><td>{study.revision}</td><td>{study.study_type === "process" ? "PFMEA" : "DFMEA"}</td><td><span className={`status-badge status-${study.status}`}>{statusLabels[study.status]}</span></td><td>{study.items.length}</td><td><Link className="text-link" to={`/fmea/${study.study_id}${handoffSearch}`}>열기 <ArrowRight aria-hidden="true" /></Link></td></tr>)}</tbody></table></div>}
        </article>

        <form className="panel compact-form" onSubmit={handleCreate}>
          <header className="panel-heading"><div><span className="eyebrow">NEW STUDY</span><h2>Study 만들기</h2></div><FilePlus2 aria-hidden="true" /></header>
          <div className="form-stack">
            <label className="field">Study ID<input ref={idRef} name="study_id" required defaultValue="PFMEA-001" /><small>저장 경로에 쓰이는 변경 불가 식별자</small></label>
            <label className="field">Study 이름<input name="name" required defaultValue="Connector Assembly" /></label>
            <label className="field">유형<select name="study_type" defaultValue="process"><option value="process">Process FMEA</option><option value="design">Design FMEA</option></select></label>
            <label className="field">적용 표준 버전<input name="standard_version" required defaultValue="customer-standard-2026" /><small>고객이 적법하게 제공한 표준의 버전을 기록합니다.</small></label>
            <label className="field">작성자<input name="actor" required defaultValue="quality.engineer" /></label>
            <Button type="submit" variant="primary" loading={submitting} icon={<FilePlus2 />}>Study 만들기</Button>
            <p className="supporting-copy">공정 단계 3개, 고장 분석 4건, 권고 조치 2건이 들어 있는 데모 PFMEA로 흐름을 먼저 살펴볼 수 있습니다.</p>
            <Button type="button" loading={demoState === "seeding"} icon={<Sparkles />} onClick={() => void openDemoStudy()}>{demoExists ? "데모 PFMEA 열기" : "데모 PFMEA 만들기"}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}
