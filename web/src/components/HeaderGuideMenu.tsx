import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, LibraryBig, X } from "lucide-react";
import { Link } from "react-router-dom";
import { manualSections } from "../manual";
import { playbooks, scenarioCount } from "../playbooks";

type GuideLink = { label: string; to: string; hint?: string };
type GuideGroup = { title: string; to: string; hint: string; links: GuideLink[] };

function GuideMenu({ id, label, icon, eyebrow, title, description, groups, footer }: { id: string; label: string; icon: ReactNode; eyebrow: string; title: string; description: string; groups: GuideGroup[]; footer: GuideLink }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); triggerRef.current?.focus(); };

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return <div className="favorite-menu guide-menu" ref={rootRef}>
    <button ref={triggerRef} className="favorite-menu-trigger" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((current) => !current)}>
      {icon}<span>{label}</span><ChevronDown aria-hidden="true" />
    </button>
    {open && <section id={id} className="favorite-menu-popover guide-menu-popover" aria-label={title}>
      <header><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div><button className="icon-button" type="button" aria-label={`${title} 메뉴 닫기`} onClick={close}><X aria-hidden="true" /></button></header>
      <p>{description}</p>
      <ul className="guide-menu-groups">
        {groups.map((group) => <li key={group.to}>
          <Link className="guide-menu-group" to={group.to} onClick={() => setOpen(false)}><strong>{group.title}</strong><small>{group.hint}</small></Link>
          {group.links.length > 0 && <ul className="guide-menu-links">{group.links.map((link) => <li key={link.to}><Link to={link.to} onClick={() => setOpen(false)}>{link.label}{link.hint && <small>{link.hint}</small>}</Link></li>)}</ul>}
        </li>)}
      </ul>
      <Link className="text-link" to={footer.to} onClick={() => setOpen(false)}>{footer.label}</Link>
    </section>}
  </div>;
}

/** Header menu for field playbooks. Each playbook is a submenu with its chapters. */
export function PlaybookMenu() {
  const groups = playbooks.map((playbook) => ({
    title: `${playbook.code} · ${playbook.title}`,
    to: `/playbooks/${playbook.id}`,
    hint: `시나리오 ${scenarioCount(playbook)}개`,
    links: playbook.chapters.map((chapter) => ({ label: `${chapter.phase} · ${chapter.title}`, to: `/playbooks/${playbook.id}#chapter-${chapter.id}` })),
  }));
  return <GuideMenu id="playbook-menu" label="플레이북" icon={<LibraryBig aria-hidden="true" />} eyebrow="Online Playbook" title="플레이북" description="현장 시나리오를 따라 기능 화면과 테스트 데이터를 바로 엽니다." groups={groups} footer={{ label: "전체 플레이북 목록", to: "/playbooks" }} />;
}

/** Header menu for the online user manual, grouped by menu area. */
export function ManualMenu() {
  const groups = manualSections.map((section) => ({ title: section.title, to: `/manual#section-${section.id}`, hint: section.summary, links: [] }));
  return <GuideMenu id="manual-menu" label="사용설명서" icon={<BookOpen aria-hidden="true" />} eyebrow="User Manual" title="사용설명서" description="화면별 사용법, 용어, 통계 지식을 정리했습니다." groups={groups} footer={{ label: "용어 풀이 전체 보기", to: "/manual/glossary" }} />;
}
