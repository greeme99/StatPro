import { Fragment, useEffect, useState } from "react";
import { ArrowRight, ChevronRight, Database, Download, LibraryBig } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { listWorksheets } from "../api";
import { Button } from "../components/Button";
import { findDemoWorksheet, importDemoWorksheet, type DemoWorksheet } from "../demoData";
import { findPlaybook, playbooks, scenarioCount, type CrosswalkRow, type MenuStep, type PlaybookScenario } from "../playbooks";

/** Scrolls to the element named by the URL hash after the page renders. */
export function useHashScroll() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target && typeof target.scrollIntoView === "function") target.scrollIntoView({ block: "start" });
  }, [hash]);
}

export function MenuPath({ path }: { path: MenuStep[] }) {
  return <ol className="menu-path" aria-label="메뉴 경로">
    {path.map((step, index) => <Fragment key={`${step.label}-${index}`}>
      {index > 0 && <ChevronRight aria-hidden="true" />}
      <li>{step.to ? <Link to={step.to}>{step.label}</Link> : <span>{step.label}</span>}</li>
    </Fragment>)}
  </ol>;
}

function csvRows(csv: string) {
  return csv.trim().split("\n").map((line) => line.split(","));
}

function downloadCsv(dataset: DemoWorksheet) {
  const blob = new Blob([`\uFEFF${dataset.csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `statpro-demo-${dataset.key}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function DatasetCard({ dataset }: { dataset: DemoWorksheet }) {
  const navigate = useNavigate();
  const [state, setState] = useState<"idle" | "opening">("idle");
  const [error, setError] = useState("");
  const [header, ...body] = csvRows(dataset.csv);

  async function openWorksheet() {
    setState("opening");
    setError("");
    try {
      const page = await listWorksheets(100); // API maximum page size
      const existing = page.items.find(({ worksheet }) => worksheet.name === dataset.name);
      const target = existing ?? await importDemoWorksheet(dataset);
      navigate(`/data/${target.worksheet_id}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "작업표를 열지 못했습니다.");
      setState("idle");
    }
  }

  return <section className="playbook-dataset" aria-label={`테스트 데이터 ${dataset.name}`}>
    <header><Database aria-hidden="true" /><div><strong>{dataset.name}</strong><small>{dataset.purpose} · {body.length}행</small></div></header>
    <div className="table-scroll"><table>
      <caption className="sr-only">{dataset.name} 앞부분 5행</caption>
      <thead><tr>{header.map((cell) => <th scope="col" key={cell}>{cell}</th>)}</tr></thead>
      <tbody>{body.slice(0, 5).map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
    </table></div>
    <div className="playbook-dataset-actions">
      <Button type="button" icon={<Database />} loading={state === "opening"} onClick={() => void openWorksheet()} aria-label={`${dataset.name} 작업표로 열기`}>작업표로 열기</Button>
      <Button type="button" variant="ghost" icon={<Download />} onClick={() => downloadCsv(dataset)} aria-label={`${dataset.name} CSV 내려받기`}>CSV 내려받기</Button>
    </div>
    {error && <div className="error-banner" role="alert"><p>{error}</p></div>}
  </section>;
}

function ScenarioCard({ scenario }: { scenario: PlaybookScenario }) {
  const datasets = scenario.datasets.map(findDemoWorksheet).filter((dataset): dataset is DemoWorksheet => Boolean(dataset));
  return <article className="panel playbook-scenario" id={`scenario-${scenario.id}`} aria-labelledby={`scenario-${scenario.id}-title`}>
    <header className="panel-heading"><div><span className="eyebrow">{scenario.id}</span><h3 id={`scenario-${scenario.id}-title`}>{scenario.title}</h3></div></header>
    <div className="playbook-scenario-body">
      <p className="playbook-question"><strong>현장 질문</strong>{scenario.question}</p>
      <div className="playbook-screens">
        <h4>기능 화면 바로가기</h4>
        <ul>{scenario.screens.map((screen) => <li key={screen.to}>
          <MenuPath path={screen.path} />
          <Link className="button button-primary playbook-open" to={screen.to}><span>{screen.label} 열기</span><ArrowRight aria-hidden="true" /></Link>
        </li>)}</ul>
        <p className="method-note">{scenario.prefill}</p>
      </div>
      <dl className="playbook-facts">
        <div><dt>진행 순서</dt><dd>{scenario.steps}</dd></div>
        <div><dt>데모 결과</dt><dd>{scenario.result}</dd></div>
        <div><dt>통계적 의미</dt><dd>{scenario.meaning}</dd></div>
        <div><dt>의사결정</dt><dd>{scenario.decision}</dd></div>
        <div><dt>현장 착안점</dt><dd>{scenario.tip}</dd></div>
        {scenario.reference && <div><dt>참고 사례</dt><dd>{scenario.reference}</dd></div>}
      </dl>
      {datasets.length > 0 && <div className="playbook-datasets"><h4>테스트 데이터</h4>{datasets.map((dataset) => <DatasetCard key={dataset.key} dataset={dataset} />)}</div>}
    </div>
  </article>;
}

export function PlaybookListPage() {
  return <div className="page" data-density="comfortable">
    <nav className="breadcrumb" aria-label="경로"><Link to="/home">홈 (Home)</Link><span>플레이북</span></nav>
    <section className="page-heading"><div><span className="eyebrow">Online Playbook</span><h1>플레이북</h1><p>현장 품질 문제를 시나리오로 따라가며 기능 화면과 테스트 데이터를 바로 여는 실습 안내서입니다. 화면 사용법과 용어는 사용설명서에 따로 정리했습니다.</p></div></section>
    <section className="playbook-list" aria-label="플레이북 목록">
      {playbooks.map((playbook) => <article className="panel playbook-list-item" key={playbook.id}>
        <header className="panel-heading"><div><span className="eyebrow">{playbook.code}</span><h2>{playbook.title}</h2></div><LibraryBig aria-hidden="true" /></header>
        <p>{playbook.summary}</p>
        <p className="supporting-copy">대상: {playbook.audience} · 장 {playbook.chapters.length}개 · 시나리오 {scenarioCount(playbook)}개</p>
        <Link className="text-link" to={`/playbooks/${playbook.id}`}>{playbook.code} 열기 <ArrowRight aria-hidden="true" /></Link>
      </article>)}
    </section>
  </div>;
}

function CrosswalkSection({ rows }: { rows: CrosswalkRow[] }) {
  const groups = [...new Set(rows.map((row) => row.group))];
  return <section className="playbook-chapter" id="crosswalk" aria-labelledby="crosswalk-title">
    <header><span className="eyebrow">대응표</span><h2 id="crosswalk-title">미니탭·SPSS 메뉴와 StatPro 화면</h2><p>자주 쓰는 기능의 미니탭·SPSS 메뉴 경로와 같은 일을 하는 StatPro 화면입니다. 메뉴 이름은 영어 화면 기준이며 버전에 따라 조금 다를 수 있습니다.</p></header>
    {groups.map((group) => <div className="panel playbook-crosswalk" key={group}>
      <h3>{group}</h3>
      <div className="table-scroll"><table>
        <thead><tr><th scope="col">하는 일</th><th scope="col">미니탭</th><th scope="col">SPSS</th><th scope="col">StatPro 화면</th><th scope="col">StatPro 사용법</th></tr></thead>
        <tbody>{rows.filter((row) => row.group === group).map((row) => <tr key={row.task}>
          <th scope="row">{row.task}</th><td>{row.minitab}</td><td>{row.spss}</td><td><Link to={row.screen.to}>{row.screen.label}</Link></td><td>{row.use}</td>
        </tr>)}</tbody>
      </table></div>
    </div>)}
  </section>;
}

export function PlaybookDetailPage() {
  const { playbookId } = useParams();
  const playbook = findPlaybook(playbookId);
  useHashScroll();
  if (!playbook) return <Navigate to="/playbooks" replace />;
  return <div className="page" data-density="comfortable">
    <nav className="breadcrumb" aria-label="경로"><Link to="/home">홈 (Home)</Link><Link to="/playbooks">플레이북</Link><span>{playbook.code}</span></nav>
    <section className="page-heading"><div><span className="eyebrow">{playbook.code}</span><h1>{playbook.title}</h1><p>{playbook.summary}</p></div></section>
    <nav className="playbook-toc panel" aria-label={`${playbook.code} 목차`}>
      <ol>{playbook.crosswalk && <li><a href="#crosswalk"><strong>대응표</strong> 미니탭·SPSS 메뉴와 StatPro 화면</a></li>}{playbook.chapters.map((chapter) => <li key={chapter.id}>
        <a href={`#chapter-${chapter.id}`}><strong>{chapter.phase}</strong> {chapter.title}</a>
        <ul>{chapter.scenarios.map((scenario) => <li key={scenario.id}><a href={`#scenario-${scenario.id}`}>{scenario.id} {scenario.title}</a></li>)}</ul>
      </li>)}</ol>
    </nav>
    {playbook.crosswalk && <CrosswalkSection rows={playbook.crosswalk} />}
    {playbook.chapters.map((chapter) => <section className="playbook-chapter" id={`chapter-${chapter.id}`} key={chapter.id} aria-labelledby={`chapter-${chapter.id}-title`}>
      <header><span className="eyebrow">{chapter.phase}</span><h2 id={`chapter-${chapter.id}-title`}>{chapter.title}</h2><p>{chapter.summary}</p></header>
      {chapter.scenarios.map((scenario) => <ScenarioCard key={scenario.id} scenario={scenario} />)}
    </section>)}
    {playbook.sources && <section className="playbook-chapter" id="sources" aria-labelledby="sources-title">
      <header><span className="eyebrow">참고 자료</span><h2 id="sources-title">조사한 사례집·논문·문서</h2><p>사례의 인자, 설계, 결론은 아래 자료를 바탕으로 했고, 데모 데이터는 그 경향을 따라 만든 연습용 값입니다.</p></header>
      <ul className="panel playbook-sources">{playbook.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer noopener">{source.label}</a></li>)}</ul>
    </section>}
  </div>;
}
