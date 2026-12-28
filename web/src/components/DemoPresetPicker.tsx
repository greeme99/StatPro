import { useDraftState } from "../useDraftState";

/** A select that fills a DOE form with one Playbook case; the page decides which fields each case sets. The chosen case is kept on Back, like the fields it filled. */
export function DemoPresetPicker<T extends { key: string; label: string }>({ presets, onApply }: { presets: readonly T[]; onApply: (preset: T) => void }) {
  const [chosen, setChosen] = useDraftState("demo-preset", "");
  return <section className="form-panel"><header><span className="step-index">00</span><div><h2>플레이북 데모 사례</h2><p>사례를 고르면 요인·수준·설정·응답이 플레이북 값으로 채워집니다. 고른 뒤에도 값을 바꿀 수 있습니다.</p></div></header>
    <label className="field"><span>데모 사례</span><select aria-label="플레이북 데모 사례" value={presets.some((item) => item.key === chosen) ? chosen : ""} onChange={(event) => { const preset = presets.find((item) => item.key === event.target.value); if (preset) { setChosen(preset.key); onApply(preset); } }}>
      <option value="" disabled>사례 선택</option>
      {presets.map((preset) => <option key={preset.key} value={preset.key}>{preset.label}</option>)}
    </select></label>
  </section>;
}
