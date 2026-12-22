// Online playbooks: field scenarios that link each step to the StatPro screen and its demo data.
// To add Playbook-02, append another Playbook to `playbooks`; the header menu and pages pick it up.

/** One step of a menu path. A step with `to` is a link to that screen. */
export type MenuStep = { label: string; to?: string };

/** A screen the scenario opens, with the menu path that reaches it. */
export type ScenarioScreen = { label: string; path: MenuStep[]; to: string };

export type PlaybookScenario = {
  id: string;
  title: string;
  question: string;
  screens: ScenarioScreen[];
  /** Keys of `demoWorksheets` used by this scenario. */
  datasets: string[];
  /** What the function screen already holds when it opens. */
  prefill: string;
  steps: string;
  result: string;
  meaning: string;
  decision: string;
  tip: string;
};

export type PlaybookChapter = { id: string; number: number; phase: string; title: string; summary: string; scenarios: PlaybookScenario[] };

export type Playbook = { id: string; code: string; title: string; summary: string; audience: string; chapters: PlaybookChapter[] };

const analyses: MenuStep = { label: "분석 선택", to: "/analyses" };
const hypothesis: MenuStep = { label: "가설검정" };
const spc: MenuStep = { label: "통계적 공정관리(SPC)", to: "/spc" };
const controlCharts: MenuStep = { label: "관리도", to: "/spc/control-charts" };
const qualityTools: MenuStep = { label: "핵심 품질 도구" };

const fieldQualityPlaybook: Playbook = {
  id: "playbook-01",
  code: "Playbook-01",
  title: "현장 품질개선 플레이북",
  summary: "데모 데이터로 측정 → 안정성 → 공정능력 → 원인 검증 → 개선 → 관리를 차례로 따라 하며, 결과를 현장 의사결정으로 옮기는 방법을 익힙니다.",
  audience: "품질·생산기술 담당자, 현장 리더, 개선 과제 리더",
  chapters: [
    {
      id: "measure",
      number: 4,
      phase: "측정(Measure)",
      title: "믿을 수 있는 데이터 만들기",
      summary: "출처가 분명하고, 측정 오차가 작고, 분포를 아는 데이터를 확보합니다.",
      scenarios: [
        {
          id: "M-1",
          title: "현장 데이터를 작업표로 가져오고 정리하기",
          question: "엑셀·MES에 흩어진 측정 기록을 분석에 쓸 수 있는 형태로 모을 수 있는가?",
          screens: [{ label: "작업표 및 데이터", to: "/data", path: [{ label: "작업표 및 데이터", to: "/data" }, { label: "데이터 가져오기 · 데모 데이터셋" }] }],
          datasets: ["capability"],
          prefill: "작업표 화면 아래의 데모 데이터셋 표에서 원하는 데이터를 바로 불러올 수 있습니다.",
          steps: "CSV 가져오기 → 열 요약에서 자료형·결측 확인 → 셀 수정이나 다른 작업표와 내부 조인 → 새 revision 저장",
          result: "공정능력 측정값 데모는 50행 × 4열(순번·라인·교대·측정값)이고 결측이 없습니다.",
          meaning: "결측을 0으로 채우면 평균은 낮아지고 표준편차는 커져 이후 분석이 모두 왜곡됩니다. 내부 조인은 양쪽에 키가 있는 행만 남깁니다.",
          decision: "분석에 쓸 revision 번호를 정하고, 보고서에 그 revision과 입력 지문(SHA-256)을 함께 남깁니다.",
          tip: "측정 시각·라인·교대·설비·측정자 같은 층별 변수를 처음부터 열로 넣어 두면 원인 추적이 쉬워집니다.",
        },
        {
          id: "M-2",
          title: "기초통계와 정규성으로 분포 파악하기",
          question: "이 특성의 중심과 산포는 어느 정도이고, 정규분포를 가정해도 되는가?",
          screens: [
            { label: "기초통계", to: "/analyses/descriptive-statistics", path: [analyses, { label: "데이터 요약·가정" }, { label: "기초통계", to: "/analyses/descriptive-statistics" }] },
            { label: "정규성 검정", to: "/analyses/normality", path: [analyses, { label: "데이터 요약·가정" }, { label: "정규성 검정", to: "/analyses/normality" }] },
            { label: "히스토그램", to: "/spc/tools/histogram", path: [spc, qualityTools, { label: "히스토그램", to: "/spc/tools/histogram" }] },
          ],
          datasets: ["capability"],
          prefill: "세 화면 모두 공정능력 측정값 50개가 기본값으로 들어 있습니다.",
          steps: "기초통계로 중심·산포 확인 → 정규성 검정(Jarque–Bera) → 히스토그램으로 모양 확인",
          result: "평균 100.38, 표준편차 1.07, 범위 97.9~102.9",
          meaning: "정규성 검정의 p ≥ 0.05는 정규가 아니라고 할 근거가 없다는 뜻이지 정규라는 증명이 아닙니다. 표본이 30개 미만이면 히스토그램을 함께 봅니다.",
          decision: "정규성이 깨지면 공정능력은 비정규 방식으로, 두 집단 비교는 Mann–Whitney·Wilcoxon으로 바꿉니다.",
          tip: "봉우리가 두 개면 대개 두 라인·두 금형이 섞인 것입니다. 변환보다 층별로 나눠 보는 것이 먼저입니다.",
        },
        {
          id: "M-3",
          title: "측정시스템 신뢰성 평가 (교차 Gage R&R)",
          question: "게이지와 측정자가 부품 간 차이를 구별할 만큼 정밀한가?",
          screens: [{ label: "교차 Gage R&R", to: "/analyses/msa/gage-rr", path: [analyses, { label: "분석 목적: 측정시스템 검증" }, { label: "교차 Gage R&R", to: "/analyses/msa/gage-rr" }] }],
          datasets: ["gage"],
          prefill: "부품 10 × 측정자 3 × 반복 2의 60개 측정값이 기본값으로 들어 있습니다.",
          steps: "부품·작업자·측정값 열 확인 → 연구 변동 배수 6 → 실행",
          result: "%GRR 18.8%, 반복성 13.4%, 재현성 13.2%(측정자 차이 p < 0.001), 구별 범주 수(ndc) 7",
          meaning: "부품 간 변동이 전체 분산의 96.5%라 부품 차이는 잘 가려내지만, 장비와 측정자가 비슷한 크기로 오차를 더합니다. AIAG 기준으로 10~30%는 조건부 수용입니다.",
          decision: "공정 분석은 진행하되 측정 표준서를 통일하고 측정자 교육 후 재평가합니다. 출하 판정용 게이지는 10% 미만을 목표로 합니다.",
          tip: "부품은 공정 변동 범위 전체에서 고르고, 측정 순서는 무작위로, 측정자가 이전 값을 보지 못하게 합니다.",
        },
      ],
    },
    {
      id: "analyze-stability",
      number: 5,
      phase: "분석(Analyze) ①",
      title: "공정이 안정적이고 규격을 만족하는가",
      summary: "관리도로 우연 원인만 있는지 먼저 확인하고, 안정적일 때만 공정능력을 판단합니다.",
      scenarios: [
        {
          id: "A-1",
          title: "개별값 관리도(I-MR)로 추세 잡기",
          question: "두께가 조금씩 두꺼워지는 것 같은데, 설비를 세워야 하는 수준인가?",
          screens: [{ label: "I-MR 관리도", to: "/analyses/imr/new", path: [spc, controlCharts, { label: "계량형" }, { label: "I-MR", to: "/analyses/imr/new" }] }],
          datasets: ["imr"],
          prefill: "개별 측정 30개와 WECO 규칙 세트가 기본값입니다.",
          steps: "값 확인 → 규칙 세트 WECO → 실행 → 신호 표 확인",
          result: "중심선 10.39, 관리한계 10.01~10.77. 한계 이탈은 없지만 19번째부터 중심선 위 8점 연속(WECO 규칙 4)이 반복됩니다.",
          meaning: "우연만 있다면 8점 연속으로 한쪽에 설 확률은 약 0.8%입니다. 한계 이탈이 없어도 평균이 옮겨갔다는 뜻입니다.",
          decision: "설비를 세울 일은 아니지만 19번째 무렵의 변경점(자재 로트, 공구 마모, 설정값)을 찾습니다. 원인을 찾기 전에는 관리한계를 다시 계산하지 않습니다.",
          tip: "관리한계는 공정의 목소리, 규격은 고객의 목소리입니다. 규격 안이라도 관리도 신호는 조기 경보입니다.",
        },
        {
          id: "A-2",
          title: "부분군 관리도로 일시 이상과 지속 이동 구분하기",
          question: "시간마다 뽑는 샘플에서 이상이 한 번 나온 것인가, 공정이 바뀐 것인가?",
          screens: [
            { label: "Xbar-R 관리도", to: "/analyses/spc/xbar-r", path: [spc, controlCharts, { label: "계량형" }, { label: "Xbar-R", to: "/analyses/spc/xbar-r" }] },
            { label: "Xbar-S 관리도", to: "/analyses/spc/xbar-s", path: [spc, controlCharts, { label: "계량형" }, { label: "Xbar-S", to: "/analyses/spc/xbar-s" }] },
          ],
          datasets: ["xbar-r", "xbar-s"],
          prefill: "Xbar-R은 부분군 20 × 5, Xbar-S는 부분군 20 × 8이 기본값입니다.",
          steps: "부분군 값 확인 → 실행 → 평균 차트와 산포 차트를 따로 판독",
          result: "Xbar-R은 16번째 부분군 하나만 이탈 후 복귀, Xbar-S는 18~20번째가 연속 이탈합니다. 두 산포 차트는 안정적입니다.",
          meaning: "산포 차트가 안정적이고 평균 차트만 이탈하면 평균 이동입니다. 한 점은 일회성 원인, 연속 이탈은 지속적 원인입니다.",
          decision: "Xbar-R 16번은 작업 일지로 원인을 기록하고 닫습니다. Xbar-S 18~20번은 설비·자재 점검과 해당 구간 제품 격리를 판단합니다.",
          tip: "부분군은 짧은 시간에 같은 조건에서 뽑습니다. 부분군 크기가 9 이상이면 Xbar-S를 씁니다.",
        },
        {
          id: "A-3",
          title: "계수형 관리도(p)로 불량률 급증 판단하기",
          question: "오늘 불량이 많이 나왔는데, 평소의 들쭉날쭉인가 특별한 일인가?",
          screens: [{ label: "p 관리도", to: "/analyses/spc/attribute?chart=p", path: [spc, controlCharts, { label: "계수형" }, { label: "p", to: "/analyses/spc/attribute?chart=p" }] }],
          datasets: ["attribute"],
          prefill: "25일간 일별 검사 수(200)와 불량 수가 기본값입니다.",
          steps: "차트 종류 p → 검사 수·불량 수 확인 → 실행",
          result: "평균 불량률 3.26%, 관리상한 7.03%. 19일차(13.5%)만 신호입니다.",
          meaning: "5.5%인 날도 우연 변동 범위입니다. 이런 날마다 대책을 세우면 과잉 조정으로 공정이 흔들립니다.",
          decision: "19일차만 특별 원인으로 추적합니다. 평균 3.26% 자체를 낮추는 일은 개선 과제로 따로 잡습니다.",
          tip: "검사 수가 날마다 다르면 불량률(p)로 봅니다. 검사 수가 수천 개면 Laney P′ 차트를 씁니다.",
        },
        {
          id: "A-4",
          title: "공정능력(Cp·Cpk·Ppk)으로 고객 요구 대응력 판단하기",
          question: "고객이 Cpk 1.33을 요구하는데, 우리 공정은 어느 정도이고 무엇을 개선해야 하는가?",
          screens: [{ label: "공정능력 분석", to: "/analyses/capability", path: [{ label: "분석 선택", to: "/analyses?goal=capability" }, { label: "분석 목적: 공정능력" }, { label: "공정능력 분석", to: "/analyses/capability" }] }],
          datasets: ["capability"],
          prefill: "측정값 50개와 LSL 95, USL 105, 목표 100이 기본값입니다.",
          steps: "규격·목표 확인 → 실행 → 지수와 히스토그램의 규격선 위치 확인",
          result: "Cp 1.65, Cpk 1.53(상한 쪽), Ppk 1.44, 예상 불량 약 8.4 ppm",
          meaning: "Cp와 Cpk의 차이는 중심 치우침, Cpk와 Ppk의 차이는 시간에 따른 변동 때문입니다. 50개 표본에서 Cpk의 95% 신뢰구간은 약 ±0.3입니다.",
          decision: "고객 요구 1.33은 충족합니다. 가장 싼 개선은 중심을 0.38 내리는 설정값 조정입니다.",
          tip: "공정능력은 관리도가 안정적일 때만 의미가 있습니다. 평균이 규격 밖이라는 경고가 나오면 규격 단위부터 확인합니다.",
        },
      ],
    },
    {
      id: "analyze-cause",
      number: 6,
      phase: "분석(Analyze) ②",
      title: "원인을 데이터로 검증하기",
      summary: "현장 가설을 데이터로 확인합니다. 차이가 우연인가(p값), 돈이 될 만큼 큰가(신뢰구간)를 함께 봅니다.",
      scenarios: [
        {
          id: "C-1",
          title: "파레토로 공략할 불량 고르기",
          question: "불량 유형이 많은데 어디부터 손대야 하는가?",
          screens: [{ label: "파레토 차트", to: "/spc/tools/pareto-chart?example=demo", path: [spc, qualityTools, { label: "파레토 차트", to: "/spc/tools/pareto-chart?example=demo" }] }],
          datasets: ["pareto"],
          prefill: "플레이북에서 열면 불량 유형 6개, 총 120건이 채워진 상태로 열립니다.",
          steps: "분류별 건수 확인 → 기준 80% → 파레토 분석 실행",
          result: "스크래치 48건(40.0%), 치수 불량 31건(누적 65.8%), 버 19건(누적 81.7%)",
          meaning: "상위 3유형이 전체의 80%를 넘습니다. 소수의 핵심 원인에 자원을 모으는 근거가 됩니다.",
          decision: "상위 3유형에 개선 자원을 모으고, 건수 대신 손실 금액으로 다시 그려 순위가 바뀌는지 확인합니다.",
          tip: "기간을 바꿔도 순위가 유지되는지 봅니다. 한 달만 보면 특정 로트 사고가 1위를 차지할 수 있습니다.",
        },
        {
          id: "C-2",
          title: "층별과 산점도로 가설 세우기",
          question: "조건에 따라 결과가 다른가? 공정 변수와 품질 특성은 함께 움직이는가?",
          screens: [
            { label: "계층화", to: "/spc/tools/stratification", path: [spc, qualityTools, { label: "계층화", to: "/spc/tools/stratification" }] },
            { label: "산점도", to: "/spc/tools/scatter-diagram", path: [spc, qualityTools, { label: "산점도", to: "/spc/tools/scatter-diagram" }] },
          ],
          datasets: ["anova", "regression"],
          prefill: "계층화는 조건 A·B·C 각 8개, 산점도는 온도와 강도 30건이 기본값입니다.",
          steps: "층별 기준 선택 → 그룹별 평균 비교 → 산점도로 관계 방향 확인",
          result: "조건별 평균이 97.9 < 100.3 < 101.7로 갈라지고, 온도와 강도는 강한 양의 관계를 보입니다.",
          meaning: "그래프는 가설을 만드는 도구이고 증명은 검정이 합니다. 상관은 인과가 아니므로 실험으로 확인합니다.",
          decision: "조건 차이는 C-5 분산분석으로, 온도 효과는 C-7 회귀와 I-1 실험으로 검증합니다.",
          tip: "층별 기준은 4M(사람·설비·자재·방법)과 측정·환경에서 고릅니다.",
        },
        {
          id: "C-3",
          title: "개선 전후 비교 (대응표본 t, Wilcoxon)",
          question: "같은 제품 12개를 개선 전후로 측정했다. 정말 좋아졌는가?",
          screens: [
            { label: "대응표본 t-검정", to: "/analyses/hypothesis/paired-t", path: [analyses, hypothesis, { label: "대응표본 t-검정", to: "/analyses/hypothesis/paired-t" }] },
            { label: "Wilcoxon 부호순위 검정", to: "/analyses/hypothesis/wilcoxon-signed-rank", path: [analyses, hypothesis, { label: "Wilcoxon 부호순위 검정", to: "/analyses/hypothesis/wilcoxon-signed-rank" }] },
          ],
          datasets: ["before-after"],
          prefill: "같은 시료 12쌍의 개선 전후 값이 기본값입니다.",
          steps: "개선 전·후 열 확인 → 실행 → 차이의 신뢰구간 확인",
          result: "평균 차이 +1.00, 95% 신뢰구간 +0.68~+1.32, p < 0.001. Wilcoxon도 p = 0.003",
          meaning: "같은 대상을 짝지어 비교하면 개체 간 차이가 상쇄되어 작은 개선도 잡아냅니다.",
          decision: "신뢰구간 하한 +0.68이 실무 목표를 넘는지로 표준화 여부를 정합니다.",
          tip: "짝이 맞는지(같은 시료 번호인지) 꼭 확인합니다.",
        },
        {
          id: "C-4",
          title: "독립된 두 집단 비교 (Welch t, Mann–Whitney)",
          question: "개선 전 로트와 개선 후 로트의 평균과 산포가 달라졌는가?",
          screens: [
            { label: "독립표본 t-검정", to: "/analyses/hypothesis/independent-welch-t", path: [analyses, hypothesis, { label: "독립표본 t-검정", to: "/analyses/hypothesis/independent-welch-t" }] },
            { label: "Mann–Whitney U 검정", to: "/analyses/hypothesis/mann-whitney-u", path: [analyses, hypothesis, { label: "Mann–Whitney U 검정", to: "/analyses/hypothesis/mann-whitney-u" }] },
          ],
          datasets: ["two-groups"],
          prefill: "개선 전 15개, 개선 후 15개가 기본값입니다.",
          steps: "두 집단 값 확인 → 실행 → 평균 차이와 표준편차 변화를 함께 확인",
          result: "평균 차이 +1.41, 95% 신뢰구간 +0.50~+2.32, p = 0.004. 표준편차 1.52 → 0.76",
          meaning: "Welch 방식은 두 집단의 분산이 다르다고 보고 계산하므로 산포가 달라진 이번 경우에 맞습니다.",
          decision: "평균 향상보다 산포 절반 감소가 공정능력에 더 큰 효과입니다. 보고서에 두 효과를 함께 적습니다.",
          tip: "신뢰구간이 넓은 것은 표본이 15개씩이기 때문입니다. 정밀도가 필요하면 표본수 계획부터 합니다.",
        },
        {
          id: "C-5",
          title: "세 조건 이상 비교 (일원 분산분석, Kruskal–Wallis)",
          question: "세 가지 공정 조건 중 어느 것이 좋은가?",
          screens: [
            { label: "일원 분산분석", to: "/analyses/hypothesis/one-way-anova", path: [analyses, hypothesis, { label: "일원 분산분석", to: "/analyses/hypothesis/one-way-anova" }] },
            { label: "Kruskal–Wallis 검정", to: "/analyses/hypothesis/kruskal-wallis", path: [analyses, hypothesis, { label: "Kruskal–Wallis 검정", to: "/analyses/hypothesis/kruskal-wallis" }] },
          ],
          datasets: ["anova"],
          prefill: "조건 A·B·C 각 8개가 기본값입니다.",
          steps: "조건별 값 확인 → 실행 → F, p, η² 확인",
          result: "F = 34.2, p < 0.001, η² = 0.77. 조건이 전체 변동의 77%를 설명합니다.",
          meaning: "분산분석은 적어도 한 조건이 다르다는 것까지만 말합니다. 어느 쌍이 다른지는 사후 비교가 필요합니다.",
          decision: "클수록 좋은 특성이면 조건 C를 표준 조건 후보로 올리고 비용·생산성과 함께 비교합니다.",
          tip: "조건별 시료를 같은 기간·같은 자재로 만들어야 조건 효과만 비교됩니다.",
        },
        {
          id: "C-6",
          title: "단일 표본 t로 목표값 이탈 확인",
          question: "공정 평균이 목표 100에 맞춰져 있는가?",
          screens: [{ label: "단일 표본 t-검정", to: "/analyses/hypothesis/one-sample-t", path: [analyses, hypothesis, { label: "단일 표본 t-검정", to: "/analyses/hypothesis/one-sample-t" }] }],
          datasets: ["one-sample"],
          prefill: "측정값 20개와 목표 100이 기본값입니다.",
          steps: "목표값 확인 → 실행",
          result: "평균 100.99, 차이 +0.99, 95% 신뢰구간 100.29~101.69, p = 0.008",
          meaning: "신뢰구간에 목표 100이 들어 있지 않아 목표보다 높게 운영되고 있습니다.",
          decision: "설정값을 조정하고, 조정 후 C-3 방식으로 효과를 확인합니다.",
          tip: "목표값은 공정 데이터를 보기 전에 정해 둡니다.",
        },
        {
          id: "C-7",
          title: "회귀로 공정 변수의 영향 수량화",
          question: "온도와 압력을 얼마나 바꾸면 강도가 얼마나 달라지는가?",
          screens: [{ label: "선형회귀 분석", to: "/analyses/regression/linear", path: [analyses, { label: "회귀·예측" }, { label: "선형회귀 분석", to: "/analyses/regression/linear" }] }],
          datasets: ["regression"],
          prefill: "온도·압력·강도 30건이 기본값입니다.",
          steps: "Y(강도)와 X(온도·압력) 확인 → 실행 → 계수·R²·VIF 확인",
          result: "강도 = 13.07 + 0.196 × 온도 + 0.116 × 압력, R² 0.915, 잔차 표준오차 1.15, 최대 VIF 1.03",
          meaning: "온도 1℃에 강도 +0.20, 압력 1단위에 +0.12입니다. VIF가 1에 가까워 계수를 믿을 수 있습니다.",
          decision: "강도를 맞추는 1차 수단은 온도입니다. 운전 기록 범위(온도 181~230) 밖으로 외삽하지 않습니다.",
          tip: "운전 기록은 사람이 조정한 결과라 원인과 결과가 섞일 수 있습니다. 관계는 실험으로 확정합니다.",
        },
      ],
    },
    {
      id: "improve",
      number: 7,
      phase: "개선(Improve)",
      title: "실험계획법으로 최적 조건 찾기",
      summary: "요인을 동시에 바꿔 적은 실험으로 주효과와 교호작용을 찾고 최적 조건을 정합니다.",
      scenarios: [
        {
          id: "I-1",
          title: "2³ 완전요인실험으로 강도 올리기",
          question: "온도·압력·시간 중 무엇이 강도를 올리고, 어떤 조합이 가장 좋은가?",
          screens: [{ label: "완전요인 설계", to: "/analyses/doe/full-factorial", path: [{ label: "실험계획법(DOE)", to: "/doe" }, { label: "설계 유형" }, { label: "완전요인", to: "/analyses/doe/full-factorial" }] }],
          datasets: ["doe"],
          prefill: "요인 3개(온도 180/220, 압력 50/80, 시간 20/40), 반복 2, 응답 16개가 기본값입니다.",
          steps: "요인·수준 확인 → 교호작용 2차까지 → 목표 최대화 → 실행 → 효과·최적 조건 확인",
          result: "온도 +9.33, 압력 +5.50, 온도×압력 +3.20(모두 p < 0.001), 시간 +1.05(p = 0.043). 최적 220·80·40에서 예측 강도 69.6",
          meaning: "교호작용이 유의하면 주효과를 따로 해석하지 않습니다. 압력 효과는 온도가 낮을 때 약 +2.3, 높을 때 약 +8.7입니다.",
          decision: "온도와 압력은 높은 수준으로 고정하고, 시간은 강도 이득과 사이클 타임 비용을 비교해 정합니다. 확정 전에 확인 실험 3~5회를 합니다.",
          tip: "최적 조건이 실험 범위의 꼭짓점이면 범위를 넓힌 추가 실험이나 중심합성계획(CCD)으로 곡면을 확인합니다.",
        },
      ],
    },
    {
      id: "control",
      number: 8,
      phase: "관리(Control)",
      title: "개선을 유지하고 재발을 막기",
      summary: "무엇을, 어떤 차트로, 얼마나 자주 보고, 신호가 나면 누가 무엇을 하는지 정합니다.",
      scenarios: [
        {
          id: "K-1",
          title: "작은 변화를 빨리 잡는 EWMA·CUSUM",
          question: "평균이 조금씩 흘러가는 것을 불량이 나기 전에 알 수 있는가?",
          screens: [
            { label: "EWMA 관리도", to: "/analyses/spc/ewma", path: [spc, controlCharts, { label: "계량형" }, { label: "EWMA", to: "/analyses/spc/ewma" }] },
            { label: "CUSUM 관리도", to: "/analyses/spc/cusum", path: [spc, controlCharts, { label: "계량형" }, { label: "CUSUM", to: "/analyses/spc/cusum" }] },
          ],
          datasets: ["ewma-cusum"],
          prefill: "목표 50, σ 1, 값 30개가 기본값입니다(EWMA λ 0.2, CUSUM k 0.5·h 4).",
          steps: "목표·σ 확인 → 실행 → 신호 시작 시점 확인",
          result: "CUSUM은 22번째 값부터 상향 신호, EWMA는 마지막 값 50.66으로 한계 안입니다.",
          meaning: "일반 관리도는 큰 변화에 강하고 1σ 안팎의 작은 지속 변화는 늦게 잡습니다. EWMA·CUSUM은 누적으로 이를 먼저 보여 줍니다.",
          decision: "불량 비용이 큰 핵심 특성은 I-MR과 CUSUM을 함께 운영하고, 신호 시 보정값 조정 절차를 둡니다.",
          tip: "목표값과 σ는 개선 후 안정 구간에서 고정하고 매번 다시 계산하지 않습니다.",
        },
        {
          id: "K-2",
          title: "관리 계획과 이상 대응 절차 만들기",
          question: "신호가 나면 누가, 무엇을, 언제 하는가?",
          screens: [{ label: "관리도 작업공간", to: "/spc/control-charts", path: [spc, { label: "관리도", to: "/spc/control-charts" }] }],
          datasets: ["xbar-r", "attribute"],
          prefill: "A-1~A-3과 K-1의 데모 결과를 신호 유형별 예시로 씁니다.",
          steps: "신호 유형 정리 → 1차(현장)·2차(품질·기술) 반응 정의 → 관리 계획서에 반영",
          result: "한계 밖 1점(Xbar-R 16번, p 19일차), 연속 이탈(Xbar-S 18~20번), 추세(I-MR 19번 이후), 누적 신호(CUSUM 22번 이후)",
          meaning: "신호 유형마다 원인의 성격이 다르므로 반응도 달라야 합니다.",
          decision: "한계 밖 1점은 기록 후 재측정, 연속 이탈은 격리·선별 판단, 추세는 변경점 확인, 누적 신호는 보정값 점검으로 정합니다.",
          tip: "반응 절차가 없는 관리도는 그림일 뿐입니다. 신호 대응 시간을 성과 지표로 관리합니다.",
        },
        {
          id: "K-3",
          title: "FMEA로 재발 방지와 예방을 관리하기",
          question: "이번에 배운 것을 어떻게 다음 공정·다음 제품에 남기는가?",
          screens: [{ label: "FMEA", to: "/fmea", path: [{ label: "고장 형태 및 영향 분석(FMEA)", to: "/fmea" }, { label: "데모 PFMEA 열기" }] }],
          datasets: [],
          prefill: "FMEA 화면의 '데모 PFMEA 열기(만들기)'로 커넥터 조립 공정 PFMEA(고장 모드 4건)를 엽니다.",
          steps: "데모 PFMEA 열기 → 7단계 카드에서 남은 항목 확인 → 고장 모드 추가 → 검토 요청",
          result: "고장 모드 4건, 조치 2건이 등록된 PFMEA가 열립니다.",
          meaning: "발생도는 Cpk·ppm으로, 검출도는 Gage R&R과 관리도 운영 여부로 근거를 대면 점수가 데이터에 기반하게 됩니다.",
          decision: "심각도가 높은 항목은 RPN이 낮아도 먼저 조치합니다(AIAG-VDA 조치 우선순위). 조치 후 다시 평가해 revision으로 남깁니다.",
          tip: "관리도 신호·고객 클레임·공정 변경이 생길 때마다 갱신하는 살아있는 문서로 운영합니다.",
        },
      ],
    },
  ],
};

const summaryGroup: MenuStep = { label: "데이터 요약·가정" };
const powerGroup: MenuStep = { label: "검정력·표본수 계획" };

const basicStatisticsPlaybook: Playbook = {
  id: "playbook-02",
  code: "Playbook-02",
  title: "현장 기초통계 활용 플레이북",
  summary: "입고 검사, 공정 점검, 라인·교대 비교, 시험 계획처럼 현장에서 매일 생기는 질문을 기초통계로 답하는 방법을 사례로 익힙니다.",
  audience: "품질 검사원, 공정·생산 담당자, 구매·협력사 관리 담당자, 신입 품질 엔지니어",
  chapters: [
    {
      id: "summarize",
      number: 1,
      phase: "요약",
      title: "데이터를 숫자 몇 개로 요약하기",
      summary: "판단하기 전에 중심·산포·분포 모양부터 확인합니다. 평균 하나만 보고하면 산포에서 생기는 불량을 놓칩니다.",
      scenarios: [
        {
          id: "B-1",
          title: "입고 검사 측정값을 보고서용으로 요약하기",
          question: "협력사에서 들어온 로트 50개를 측정했다. 이 로트를 한 줄로 보고하면 무엇을 적어야 하는가?",
          screens: [{ label: "기초통계", to: "/analyses/descriptive-statistics", path: [analyses, summaryGroup, { label: "기초통계", to: "/analyses/descriptive-statistics" }] }],
          datasets: ["capability"],
          prefill: "측정값 50개가 기본값으로 들어 있습니다.",
          steps: "측정값 확인 → 실행 → 평균·표준편차·사분위수·평균 신뢰구간 확인",
          result: "평균 100.38, 표준편차 1.07, 평균의 95% 신뢰구간 100.07~100.68, 중앙값 100.4, 사분위 범위 99.8~100.98, 최소 97.9·최대 102.9",
          meaning: "평균과 중앙값이 거의 같고 왜도가 0에 가까워 좌우 대칭입니다. 신뢰구간은 이 로트의 참 평균이 있을 범위이고, 개별 제품이 들어올 범위는 평균 ±3 표준편차(약 97.2~103.6)입니다.",
          decision: "보고서에는 평균 ± 표준편차와 n을 함께 적습니다. 규격(95~105)과 비교할 때는 신뢰구간이 아니라 개별값 범위를 봅니다.",
          tip: "협력사 성적서의 평균만 받지 말고 표준편차와 시료 수를 함께 요구하세요. 같은 평균이라도 산포가 2배면 규격 이탈률은 크게 달라집니다.",
        },
        {
          id: "B-2",
          title: "분포 모양 확인하고 정규성 가정 점검하기",
          question: "이 데이터로 공정능력이나 t-검정을 써도 되는가?",
          screens: [
            { label: "정규성 검정", to: "/analyses/normality", path: [analyses, summaryGroup, { label: "정규성 검정", to: "/analyses/normality" }] },
            { label: "히스토그램", to: "/spc/tools/histogram", path: [spc, qualityTools, { label: "히스토그램", to: "/spc/tools/histogram" }] },
          ],
          datasets: ["capability"],
          prefill: "두 화면 모두 같은 측정값 50개가 기본값입니다.",
          steps: "히스토그램으로 모양 확인 → 정규성 검정 실행 → p값과 왜도·첨도 확인",
          result: "Jarque–Bera p = 1.00, 왜도 0.00, 첨도 3.00으로 정규분포의 값과 거의 같습니다.",
          meaning: "정규성을 의심할 근거가 없으므로 평균·표준편차 기반 방법(t-검정, 공정능력)을 쓸 수 있습니다.",
          decision: "이 데이터는 정규 가정 방법으로 진행합니다. 봉우리가 둘이거나 한쪽 꼬리가 길면 층별로 나누거나 비모수 방법을 씁니다.",
          tip: "검사 장비의 분해능이 낮아 같은 값이 반복되면 히스토그램이 이빨 빠진 모양이 됩니다. 이때는 정규성보다 측정 분해능을 먼저 점검합니다.",
        },
      ],
    },
    {
      id: "against-target",
      number: 2,
      phase: "기준 비교",
      title: "목표·계약 기준과 비교하기",
      summary: "측정값이 목표와 다른지, 불량률이 계약 기준을 넘는지 데이터로 판단합니다.",
      scenarios: [
        {
          id: "B-3",
          title: "설비 셋업 후 평균이 목표에 맞는지 확인하기",
          question: "금형 교체 후 시료 20개를 쟀다. 목표 100에 맞게 셋업됐는가?",
          screens: [{ label: "단일 표본 t-검정", to: "/analyses/hypothesis/one-sample-t", path: [analyses, hypothesis, { label: "단일 표본 t-검정", to: "/analyses/hypothesis/one-sample-t" }] }],
          datasets: ["one-sample"],
          prefill: "측정값 20개와 목표 100이 기본값입니다.",
          steps: "목표값 100 확인 → 양측 검정 → 실행 → 평균 차이와 신뢰구간 확인",
          result: "평균 100.99, 차이 +0.99, 95% 신뢰구간 100.29~101.69, p = 0.008",
          meaning: "신뢰구간에 100이 없으므로 셋업이 목표보다 약 1 높습니다. 차이는 작아 보여도 우연으로 보기 어렵습니다.",
          decision: "양산 전에 보정값을 약 −1 조정하고, 조정 후 다시 5~10개를 재서 확인합니다.",
          tip: "초품 1개로 셋업을 승인하면 우연 변동에 속기 쉽습니다. 최소 5개 이상의 평균으로 판단하세요.",
        },
        {
          id: "B-4",
          title: "협력사 로트의 불량률이 계약 기준을 넘는지 판단하기",
          question: "계약 불량률은 5%인데, 입고 로트에서 100개 중 20개가 불량이었다. 반품 근거가 되는가?",
          screens: [{ label: "단일 비율 검정", to: "/analyses/hypothesis/one-sample-proportion", path: [analyses, hypothesis, { label: "단일 비율 검정", to: "/analyses/hypothesis/one-sample-proportion" }] }],
          datasets: ["supplier-lot"],
          prefill: "불량 20, 검사 수 100, 목표 불량률 0.05가 기본값입니다.",
          steps: "불량 수·검사 수·목표 비율 입력 → 실행 → 관측 비율과 Wilson 신뢰구간 확인",
          result: "관측 불량률 20%, 95% 신뢰구간(Wilson) 13.3~28.9%, p < 0.001",
          meaning: "신뢰구간 하한 13.3%도 계약 5%보다 훨씬 높아 우연으로 설명할 수 없습니다. Wilson 구간은 불량률이 작거나 표본이 적을 때도 정확도가 유지됩니다.",
          decision: "로트를 불합격 처리하고 협력사에 시정조치를 요청합니다. 통보서에는 관측 불량률과 신뢰구간을 함께 적습니다.",
          tip: "표본 크기가 작으면 한두 개 불량만으로도 비율이 크게 흔들립니다. 반품 기준은 관측 비율이 아니라 신뢰구간 하한으로 정하면 분쟁이 줄어듭니다.",
        },
      ],
    },
    {
      id: "compare-groups",
      number: 3,
      phase: "그룹 비교",
      title: "라인·교대·조건 사이 차이 확인하기",
      summary: "합격·불합격 같은 범주형 결과를 두 그룹 이상에서 비교합니다.",
      scenarios: [
        {
          id: "B-5",
          title: "두 라인의 불량률 차이 확인하기",
          question: "라인 A는 100개 중 20개, 라인 B는 100개 중 5개가 불량이다. 라인 A에 문제가 있는가?",
          screens: [{ label: "두 비율 비교", to: "/analyses/hypothesis/two-sample-proportion", path: [analyses, hypothesis, { label: "두 비율 비교", to: "/analyses/hypothesis/two-sample-proportion" }] }],
          datasets: ["line-defects"],
          prefill: "라인 A 20/100, 라인 B 5/100이 기본값입니다.",
          steps: "두 라인의 불량 수·검사 수 입력 → 실행 → 차이와 신뢰구간 확인",
          result: "불량률 차이 15%p, 95% 신뢰구간 6.1~23.9%p, p = 0.001",
          meaning: "신뢰구간이 0을 포함하지 않아 라인 A의 불량률이 실제로 높습니다. 차이는 최소 6%p로 볼 수 있습니다.",
          decision: "라인 A의 4M(작업자·설비·자재·방법)을 라인 B와 비교 점검합니다. 차이 하한 6%p를 개선 효과의 최소 기대치로 씁니다.",
          tip: "두 라인의 제품·자재가 같은지 먼저 확인하세요. 라인 A만 난이도 높은 모델을 생산했다면 라인 문제가 아닙니다.",
        },
        {
          id: "B-6",
          title: "교대와 합격 여부의 연관성 확인하기",
          question: "야간 교대에 불합격이 많은 것 같다. 우연인가, 교대와 관련이 있는가?",
          screens: [{ label: "카이제곱 독립성 검정", to: "/analyses/hypothesis/chi-square-independence", path: [analyses, hypothesis, { label: "카이제곱 독립성 검정", to: "/analyses/hypothesis/chi-square-independence" }] }],
          datasets: ["shift-pass"],
          prefill: "주간(합격 90, 불합격 10)과 야간(합격 70, 불합격 30) 분할표가 기본값입니다.",
          steps: "행(교대)·열(판정)과 건수 입력 → 실행 → 관측·기대 빈도와 카이제곱·Cramér's V 확인",
          result: "카이제곱 12.5, 자유도 1, p < 0.001, Cramér's V 0.25. 야간 불합격 30건은 기대 빈도 20건보다 많습니다.",
          meaning: "교대와 판정은 독립이 아닙니다. Cramér's V 0.25는 약~중간 정도의 연관성입니다. 기대 빈도가 모든 칸에서 5 이상이라 검정 조건을 만족합니다.",
          decision: "야간 교대의 조명·숙련도·점검 주기 같은 차이를 조사합니다. 교대가 원인인지는 이 검정만으로 확정할 수 없습니다.",
          tip: "범주가 3개 이상이면 관측과 기대 빈도의 차이가 가장 큰 칸부터 보세요. 그 칸이 조사 우선순위입니다.",
        },
      ],
    },
    {
      id: "relationship",
      number: 4,
      phase: "관계 보기",
      title: "두 변수가 함께 움직이는지 보기",
      summary: "공정 조건과 품질 특성 사이의 관계를 그래프와 상관계수로 확인합니다.",
      scenarios: [
        {
          id: "B-7",
          title: "공정 온도와 제품 강도의 관계 확인하기",
          question: "온도를 올리면 강도가 올라가는 것 같다. 정말 함께 움직이는가?",
          screens: [{ label: "산점도", to: "/spc/tools/scatter-diagram", path: [spc, qualityTools, { label: "산점도", to: "/spc/tools/scatter-diagram" }] }],
          datasets: ["regression"],
          prefill: "온도와 강도 30쌍이 기본값입니다.",
          steps: "X(온도)·Y(강도) 값 확인 → 실행 → 점 분포와 상관계수 r 확인",
          result: "상관계수 r = 0.91로 강한 양의 관계입니다. 같은 데이터에서 압력과 강도는 r = 0.43으로 약합니다.",
          meaning: "r은 직선 관계의 강도만 나타냅니다. 곡선 관계나 다른 변수의 영향은 r에 드러나지 않고, 상관은 인과를 뜻하지 않습니다.",
          decision: "온도를 강도의 핵심 관리 변수 후보로 올리고, 회귀분석이나 실험계획법으로 효과 크기를 확인합니다.",
          tip: "점 한두 개가 r을 크게 바꿀 수 있습니다. 동떨어진 점이 있으면 측정 오류인지 먼저 확인하세요.",
        },
      ],
    },
    {
      id: "sample-size",
      number: 5,
      phase: "표본 수 계획",
      title: "검사·시험 전에 몇 개를 볼지 정하기",
      summary: "너무 적게 보면 차이를 놓치고, 너무 많이 보면 비용이 듭니다. 찾고 싶은 차이를 먼저 정하고 필요한 개수를 계산합니다.",
      scenarios: [
        {
          id: "B-8",
          title: "두 조건의 평균 차이를 검증할 시료 수 정하기",
          question: "새 자재가 강도를 1만큼 올리는지 확인하려면 조건별로 몇 개를 시험해야 하는가?",
          screens: [{ label: "표본크기 계획", to: "/analyses/power/two-sample-mean", path: [analyses, powerGroup, { label: "표본크기 계획", to: "/analyses/power/two-sample-mean" }] }],
          datasets: [],
          prefill: "검출할 차이 1, 표준편차 1, 유의수준 0.05, 검정력 0.8이 기본값입니다.",
          steps: "검출할 차이와 과거 데이터의 표준편차 입력 → 유의수준·검정력 확인 → 실행",
          result: "조건별 16개, 총 32개가 필요합니다(효과 크기 1.0).",
          meaning: "검정력 0.8은 실제 차이가 1일 때 그 차이를 찾아낼 확률이 80%라는 뜻입니다. 차이를 절반(0.5)으로 줄이면 필요한 개수는 약 4배가 됩니다.",
          decision: "조건별 16개 이상으로 시험 계획을 세웁니다. 시료가 귀하면 같은 시료를 전후로 재는 대응 설계로 개수를 줄일 수 있는지 검토합니다.",
          tip: "표준편차는 과거 관리도나 기초통계에서 가져옵니다. 추정이 어려우면 크게 잡는 편이 안전합니다.",
        },
        {
          id: "B-9",
          title: "불량률 개선을 입증할 검사 수 정하기",
          question: "불량률을 20%에서 5%로 줄였다고 주장하려면 개선 전후로 몇 개씩 검사해야 하는가?",
          screens: [{ label: "두 비율 표본수 계획", to: "/analyses/power/two-sample-proportion", path: [analyses, powerGroup, { label: "두 비율 표본수 계획", to: "/analyses/power/two-sample-proportion" }] }],
          datasets: [],
          prefill: "비율 0.20과 0.05, 유의수준 0.05, 검정력 0.8이 기본값입니다.",
          steps: "개선 전·후 예상 불량률 입력 → 실행",
          result: "그룹별 76개, 총 152개가 필요합니다.",
          meaning: "비율 데이터는 측정값보다 정보가 적어 같은 결론에 더 많은 표본이 필요합니다. 불량률이 낮을수록 필요한 개수가 급격히 늘어납니다.",
          decision: "개선 전후 각 76개 이상을 같은 기준으로 검사하도록 검사 계획서에 반영합니다.",
          tip: "개선 효과를 측정값(치수·강도)으로도 볼 수 있다면 그쪽이 훨씬 적은 시료로 결론을 냅니다.",
        },
        {
          id: "B-10",
          title: "협력사 불량률 확인에 필요한 검사 수 정하기",
          question: "협력사 불량률이 계약 5%를 넘어 12%일 때 확실히 잡아내려면 몇 개를 검사해야 하는가?",
          screens: [{ label: "단일 비율 표본수 계획", to: "/analyses/power/one-sample-proportion", path: [analyses, powerGroup, { label: "단일 비율 표본수 계획", to: "/analyses/power/one-sample-proportion" }] }],
          datasets: [],
          prefill: "기준 비율 0.05, 예상 비율 0.12, 유의수준 0.05, 검정력 0.8이 기본값입니다.",
          steps: "계약 기준 비율과 잡아내고 싶은 비율 입력 → 실행",
          result: "검사 101개가 필요합니다.",
          meaning: "검사 수가 이보다 적으면 실제 불량률이 12%여도 20% 넘는 확률로 합격 판정을 내리게 됩니다.",
          decision: "입고 검사 표준의 시료 수를 101개 이상으로 정하거나, 로트 크기가 작으면 전수 검사를 검토합니다.",
          tip: "B-4처럼 결과를 판정할 때와 같은 검정 방식으로 표본 수를 계획해야 계획과 판정이 어긋나지 않습니다.",
        },
      ],
    },
  ],
};

export const playbooks: Playbook[] = [fieldQualityPlaybook, basicStatisticsPlaybook];

export function findPlaybook(id: string | undefined): Playbook | undefined {
  return playbooks.find((playbook) => playbook.id === id);
}

export function scenarioCount(playbook: Playbook): number {
  return playbook.chapters.reduce((total, chapter) => total + chapter.scenarios.length, 0);
}
