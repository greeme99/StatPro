import { ArrowRight, BookOpen, ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { findManualTopic, generalTerms, manualSections, type ManualTopic } from "../manual";
import { useHashScroll } from "./PlaybookPages";

function TopicPath({ topic }: { topic: ManualTopic }) {
  return <ol className="menu-path" aria-label="메뉴 경로">
    {topic.path.map((step, index) => <Fragment key={`${step}-${index}`}>{index > 0 && <ChevronRight aria-hidden="true" />}<li>{index === topic.path.length - 1 ? <Link to={topic.to}>{step}</Link> : <span>{step}</span>}</li></Fragment>)}
  </ol>;
}

export function ManualIndexPage() {
  useHashScroll();
  return <div className="page" data-density="comfortable">
    <nav className="breadcrumb" aria-label="경로"><Link to="/home">홈 (Home)</Link><span>사용설명서</span></nav>
    <section className="page-heading"><div><span className="eyebrow">User Manual</span><h1>사용설명서</h1><p>화면별 사용법, 용어, 통계 지식을 정리했습니다. 현장 적용 시나리오는 플레이북에서 다룹니다.</p></div><Link className="text-link" to="/manual/glossary">용어 풀이 전체 보기 <ArrowRight aria-hidden="true" /></Link></section>
    {manualSections.map((section) => <section className="manual-section" id={`section-${section.id}`} key={section.id} aria-labelledby={`section-${section.id}-title`}>
      <header><h2 id={`section-${section.id}-title`}>{section.title}</h2><p>{section.summary}</p></header>
      <div className="manual-topic-grid">
        {section.topics.map((topic) => <article className="panel manual-topic-card" key={topic.id}>
          <header className="panel-heading"><h3>{topic.title}</h3><BookOpen aria-hidden="true" /></header>
          <p>{topic.purpose}</p>
          <Link className="text-link" to={`/manual/${topic.id}`} aria-label={`${topic.title} 설명 보기`}>설명 보기 <ArrowRight aria-hidden="true" /></Link>
        </article>)}
      </div>
    </section>)}
  </div>;
}

export function ManualTopicPage() {
  const { topicId } = useParams();
  const found = findManualTopic(topicId);
  if (!found) return <Navigate to="/manual" replace />;
  const { section, topic } = found;
  return <div className="page" data-density="comfortable">
    <nav className="breadcrumb" aria-label="경로"><Link to="/home">홈 (Home)</Link><Link to="/manual">사용설명서</Link><Link to={`/manual#section-${section.id}`}>{section.title}</Link><span>{topic.title}</span></nav>
    <section className="page-heading"><div><span className="eyebrow">{section.title}</span><h1>{topic.title}</h1><p>{topic.purpose}</p></div></section>
    <section className="panel manual-block" aria-labelledby="manual-howto">
      <header className="panel-heading"><h2 id="manual-howto">사용법</h2></header>
      <div className="manual-block-body">
        <TopicPath topic={topic} />
        <ol className="manual-steps">{topic.howTo.map((step) => <li key={step}>{step}</li>)}</ol>
        <Link className="button button-primary playbook-open" to={topic.to}><span>{topic.title} 화면 열기</span><ArrowRight aria-hidden="true" /></Link>
      </div>
    </section>
    <section className="panel manual-block" aria-labelledby="manual-terms">
      <header className="panel-heading"><h2 id="manual-terms">용어 설명</h2></header>
      <dl className="manual-terms">{topic.terms.map((item) => <div key={item.term}><dt>{item.term}</dt><dd>{item.meaning}</dd></div>)}</dl>
    </section>
    <section className="panel manual-block" aria-labelledby="manual-knowledge">
      <header className="panel-heading"><h2 id="manual-knowledge">통계 지식</h2></header>
      <ul className="manual-knowledge">{topic.knowledge.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>
  </div>;
}

export function ManualGlossaryPage() {
  const terms = [...generalTerms, ...manualSections.flatMap((section) => section.topics.flatMap((topic) => topic.terms))]
    .filter((item, index, all) => all.findIndex((other) => other.term === item.term) === index)
    .sort((a, b) => a.term.localeCompare(b.term, "ko"));
  return <div className="page" data-density="comfortable">
    <nav className="breadcrumb" aria-label="경로"><Link to="/home">홈 (Home)</Link><Link to="/manual">사용설명서</Link><span>용어 풀이</span></nav>
    <section className="page-heading"><div><span className="eyebrow">User Manual</span><h1>용어 풀이</h1><p>StatPro 화면과 결과에 나오는 용어와 약어 {terms.length}개를 가나다·알파벳 순으로 모았습니다.</p></div></section>
    <section className="panel manual-block" aria-label="용어 목록"><dl className="manual-terms">{terms.map((item) => <div key={item.term}><dt>{item.term}</dt><dd>{item.meaning}</dd></div>)}</dl></section>
  </div>;
}
