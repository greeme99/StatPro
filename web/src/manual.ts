// Online user manual: how each screen is used, the terms on it and the statistics behind it.
// Field scenarios and decisions live in the playbooks (playbooks.ts), not here.

export type ManualTerm = { term: string; meaning: string };

export type ManualTopic = {
  id: string;
  title: string;
  /** Menu path shown on the page; the last step is the screen itself. */
  path: string[];
  to: string;
  purpose: string;
  howTo: string[];
  terms: ManualTerm[];
  knowledge: string[];
};

export type ManualSection = { id: string; title: string; summary: string; topics: ManualTopic[] };

export const manualSections: ManualSection[] = [
  {
    id: "data",
    title: "작업표와 데이터",
    summary: "분석에 쓸 데이터를 가져오고 정리하는 화면입니다.",
    topics: [
      {
        id: "worksheet",
        title: "작업표",
        path: ["작업표 및 데이터"],
        to: "/data",
        purpose: "CSV·XLSX·Parquet·SQLite 파일을 작업표로 가져오고, 열 정보를 확인하고, 수정 이력을 revision으로 남깁니다.",
        howTo: [
          "데이터 가져오기에서 파일을 고르고 작업표 이름을 정한 뒤 가져오기를 누릅니다.",
          "저장된 작업표 목록에서 작업표를 열어 열 요약(자료형·결측 수)을 확인합니다.",
          "셀을 고치거나 다른 작업표와 조인하면 새 revision으로 저장됩니다.",
          "작업표에서 분석 열기를 누르면 열을 골라 분석 화면으로 넘어갑니다.",
          "데모 데이터셋 표에서 연습용 데이터를 바로 불러올 수 있습니다.",
        ],
        terms: [
          { term: "revision", meaning: "작업표를 저장할 때마다 붙는 버전 번호입니다. 분석 결과는 어떤 revision을 썼는지 함께 기록합니다." },
          { term: "결측값", meaning: "비어 있는 셀입니다. 0과 다르며, 분석에서는 제외되거나 오류로 표시됩니다." },
          { term: "내부 조인", meaning: "두 작업표에서 키 열 값이 양쪽에 모두 있는 행만 합칩니다." },
          { term: "입력 지문(SHA-256)", meaning: "입력 데이터에서 계산한 고유 값입니다. 같은 데이터면 같은 값이 나와 재현성을 확인할 수 있습니다." },
        ],
        knowledge: [
          "결측을 0으로 채우면 평균이 낮아지고 표준편차가 커집니다. 결측은 원인을 확인한 뒤 제외하거나 별도로 표시합니다.",
          "라인·교대·설비·측정자처럼 데이터를 나눌 기준(층별 변수)을 열로 함께 두면 원인 분석이 쉬워집니다.",
        ],
      },
    ],
  },
  {
    id: "summary",
    title: "데이터 요약·가정",
    summary: "분포의 중심과 산포, 정규성 가정을 확인합니다.",
    topics: [
      {
        id: "descriptive",
        title: "기초통계",
        path: ["분석 선택", "데이터 요약·가정", "기초통계"],
        to: "/analyses/descriptive-statistics",
        purpose: "연속형 데이터의 중심·산포·사분위수와 평균 신뢰구간을 요약합니다.",
        howTo: ["측정값을 한 줄에 하나씩 입력하거나 작업표 열에서 불러옵니다.", "분석 실행을 누르고 결과 화면에서 요약 표를 확인합니다."],
        terms: [
          { term: "평균", meaning: "값의 합을 개수로 나눈 값으로, 분포의 중심을 나타냅니다." },
          { term: "표준편차", meaning: "값들이 평균에서 평균적으로 얼마나 떨어져 있는지 나타내는 산포 지표입니다." },
          { term: "사분위수(Q1·Q3)", meaning: "정렬한 데이터를 4등분하는 값입니다. Q3 − Q1을 사분위 범위(IQR)라고 합니다." },
          { term: "신뢰구간", meaning: "참값이 들어 있을 것으로 보는 범위입니다. 95% 신뢰구간이 일반적입니다." },
        ],
        knowledge: [
          "평균은 이상값에 민감하고 중앙값은 덜 민감합니다. 두 값의 차이가 크면 분포가 한쪽으로 치우쳐 있습니다.",
          "평균의 신뢰구간 폭은 표본 수의 제곱근에 반비례합니다. 폭을 절반으로 줄이려면 표본이 약 4배 필요합니다.",
        ],
      },
      {
        id: "normality",
        title: "정규성 검정",
        path: ["분석 선택", "데이터 요약·가정", "정규성 검정"],
        to: "/analyses/normality",
        purpose: "측정값이 정규분포를 따른다고 가정해도 되는지 Jarque–Bera 검정으로 점검합니다.",
        howTo: ["측정값을 입력하거나 작업표 열에서 불러옵니다.", "분석 실행 후 p값과 왜도·첨도를 확인합니다."],
        terms: [
          { term: "정규분포", meaning: "평균을 중심으로 좌우 대칭인 종 모양 분포입니다. 많은 통계 방법의 기본 가정입니다." },
          { term: "왜도", meaning: "분포의 좌우 비대칭 정도입니다. 0이면 대칭입니다." },
          { term: "첨도", meaning: "꼬리의 두께를 나타냅니다. 정규분포의 첨도는 3(초과첨도 0)입니다." },
          { term: "p값", meaning: "귀무가설이 맞다고 할 때 지금 같은 결과가 나올 확률입니다. 보통 0.05 미만이면 귀무가설을 기각합니다." },
        ],
        knowledge: [
          "p ≥ 0.05는 정규가 아니라는 근거가 없다는 뜻이지, 정규라는 증명이 아닙니다.",
          "표본이 작으면 검정력이 약해 비정규도 통과할 수 있고, 표본이 매우 크면 사소한 차이도 기각됩니다. 히스토그램을 함께 봅니다.",
        ],
      },
    ],
  },
  {
    id: "hypothesis",
    title: "가설검정",
    summary: "평균·분포의 차이가 우연인지 검증합니다.",
    topics: [
      {
        id: "one-sample-t",
        title: "단일 표본 t-검정",
        path: ["분석 선택", "가설검정", "단일 표본 t-검정"],
        to: "/analyses/hypothesis/one-sample-t",
        purpose: "공정 평균을 미리 정한 목표값과 비교합니다.",
        howTo: ["측정값과 목표값(검정 기준값)을 입력합니다.", "대립가설 방향(양측·큼·작음)을 고르고 실행합니다.", "평균 차이와 신뢰구간, p값을 확인합니다."],
        terms: [
          { term: "귀무가설(H₀)", meaning: "차이가 없다는 가설입니다. 여기서는 평균 = 목표값입니다." },
          { term: "대립가설(H₁)", meaning: "확인하고 싶은 차이입니다. 양측은 같지 않음, 단측은 크거나 작음입니다." },
          { term: "t 통계량", meaning: "평균 차이를 표준오차로 나눈 값입니다." },
          { term: "표준오차(SE)", meaning: "표본 평균의 표준편차입니다. 표준편차 ÷ √n으로 구합니다." },
        ],
        knowledge: ["신뢰구간에 목표값이 없으면 같은 유의수준의 양측 검정에서 유의합니다.", "통계적 유의성과 실무적 중요성은 다릅니다. 차이의 크기를 신뢰구간으로 판단합니다."],
      },
      {
        id: "paired",
        title: "대응표본 t-검정 · Wilcoxon 부호순위 검정",
        path: ["분석 선택", "가설검정", "대응표본 t-검정"],
        to: "/analyses/hypothesis/paired-t",
        purpose: "같은 대상을 두 번 측정한 값(전후, 두 측정기)의 차이를 검정합니다. Wilcoxon은 정규성 가정이 어려울 때 순위로 비교합니다.",
        howTo: ["첫 번째 측정과 두 번째 측정을 같은 순서(같은 시료)로 입력합니다.", "실행 후 차이의 평균·신뢰구간·p값을 확인합니다.", "비모수 검정이 필요하면 Wilcoxon 부호순위 검정 화면을 엽니다."],
        terms: [
          { term: "대응표본", meaning: "한 쌍의 값이 같은 대상에서 나온 데이터입니다." },
          { term: "차이의 표준편차", meaning: "쌍별 차이값들의 표준편차입니다. 작을수록 적은 쌍으로도 차이를 잡습니다." },
          { term: "비모수 검정", meaning: "정규분포를 가정하지 않고 순위 등을 써서 비교하는 검정입니다." },
        ],
        knowledge: ["짝을 지으면 개체 간 차이가 상쇄되어 독립 두 집단 비교보다 검정력이 높습니다.", "짝이 맞지 않는 데이터에 대응표본 검정을 쓰면 결론이 틀어집니다."],
      },
      {
        id: "two-sample",
        title: "독립표본 t-검정(Welch) · Mann–Whitney U 검정",
        path: ["분석 선택", "가설검정", "독립표본 t-검정"],
        to: "/analyses/hypothesis/independent-welch-t",
        purpose: "서로 다른 두 집단의 평균을 비교합니다. Mann–Whitney는 정규성 가정이 어려울 때 순위로 비교합니다.",
        howTo: ["두 집단의 값을 각각 입력하거나 작업표의 값 열과 집단 열을 고릅니다.", "실행 후 평균 차이, 신뢰구간, 자유도, p값과 평균 ±2 표준오차 그래프를 확인합니다."],
        terms: [
          { term: "Welch t-검정", meaning: "두 집단의 분산이 같다고 가정하지 않는 t-검정입니다." },
          { term: "자유도(df)", meaning: "추정에 쓸 수 있는 독립 정보의 수입니다. Welch 방식은 소수점 자유도를 씁니다." },
          { term: "등가성 검정(TOST)", meaning: "두 평균의 차이가 허용 범위 안에 있어 실질적으로 같다는 것을 보이는 검정입니다." },
        ],
        knowledge: ["분산이 다른데 등분산 t-검정을 쓰면 p값이 틀어질 수 있어 Welch 방식을 기본으로 씁니다.", "차이가 없다는 결론은 등가성 검정으로 보여야 합니다. 유의하지 않음은 같음을 뜻하지 않습니다."],
      },
      {
        id: "anova",
        title: "일원 분산분석 · Kruskal–Wallis 검정",
        path: ["분석 선택", "가설검정", "일원 분산분석"],
        to: "/analyses/hypothesis/one-way-anova",
        purpose: "세 개 이상 독립 집단의 평균을 한 번에 비교합니다. Kruskal–Wallis는 순위로 비교하는 비모수 검정입니다.",
        howTo: ["집단 이름과 값을 집단별로 입력하거나 작업표에서 값·집단 열을 고릅니다.", "실행 후 F, p값, η²와 집단별 평균 그래프를 확인합니다.", "분산분석이 유의하면 '집단 쌍별 평균 비교' 표에서 신뢰구간이 0을 포함하지 않는 쌍을 찾습니다."],
        terms: [
          { term: "F 통계량", meaning: "집단 간 변동을 집단 내 변동으로 나눈 값입니다. 클수록 집단 평균이 다릅니다." },
          { term: "η²(에타 제곱)", meaning: "집단 구분이 전체 변동을 설명하는 비율입니다. 효과 크기 지표입니다." },
          { term: "사후 비교", meaning: "어느 집단 쌍이 다른지 확인하는 추가 비교입니다. StatPro는 모든 쌍을 합동 분산 t로 비교하고 본페로니 보정을 적용합니다(미니탭의 Tukey보다 약간 보수적)." },
        ],
        knowledge: ["두 집단씩 t-검정을 여러 번 하면 1종 오류가 누적됩니다. 셋 이상은 분산분석으로 먼저 봅니다.", "분산분석은 적어도 한 집단이 다르다는 것까지만 알려 줍니다."],
      },
    ],
  },
  {
    id: "proportions",
    title: "비율·범주형 검정",
    summary: "불량률이나 합격·불합격처럼 세는 데이터를 비교합니다.",
    topics: [
      {
        id: "proportion-tests",
        title: "단일 비율 검정 · 두 비율 비교",
        path: ["분석 선택", "가설검정", "단일 비율 검정"],
        to: "/analyses/hypothesis/one-sample-proportion",
        purpose: "불량률을 목표값과 비교하거나(단일 비율), 두 라인·두 기간의 불량률 차이를 검증합니다(두 비율).",
        howTo: ["불량 수와 검사 수를 입력합니다. 두 비율 비교는 그룹별로 입력합니다.", "단일 비율은 목표 불량률을 입력합니다.", "실행 후 관측 비율, 신뢰구간, p값을 확인합니다."],
        terms: [
          { term: "비율(p)", meaning: "검사 수 중 불량의 비율입니다." },
          { term: "Wilson 신뢰구간", meaning: "비율의 신뢰구간 계산법 중 하나로, 비율이 0이나 1에 가깝거나 표본이 작을 때도 정확도가 유지됩니다." },
          { term: "z 통계량", meaning: "관측 비율과 기준의 차이를 표준오차로 나눈 값입니다." },
        ],
        knowledge: ["비율 데이터는 측정값보다 정보가 적어 같은 결론에 더 많은 표본이 필요합니다.", "불량이 몇 개 안 될 때는 비율 자체보다 신뢰구간의 폭을 함께 봅니다."],
      },
      {
        id: "chi-square",
        title: "카이제곱 독립성 검정",
        path: ["분석 선택", "가설검정", "카이제곱 독립성 검정"],
        to: "/analyses/hypothesis/chi-square-independence",
        purpose: "두 범주형 변수(교대·라인·공급사와 합격 여부 등)가 서로 관련이 있는지 분할표로 검정합니다.",
        howTo: ["행과 열의 범주 이름을 입력합니다.", "칸마다 건수를 입력하고 실행합니다.", "관측·기대 빈도, 카이제곱, p값, Cramér's V를 확인합니다."],
        terms: [
          { term: "분할표", meaning: "두 범주형 변수의 조합별 건수를 행과 열로 정리한 표입니다." },
          { term: "기대 빈도", meaning: "두 변수가 관계없다고 할 때 각 칸에 예상되는 건수입니다." },
          { term: "Cramér's V", meaning: "연관성의 크기를 0~1로 나타낸 값입니다. 0.1은 약함, 0.3은 중간, 0.5는 강함으로 봅니다(자유도 1 기준)." },
        ],
        knowledge: ["모든 칸의 기대 빈도가 5 이상이어야 근사가 정확합니다.", "연관이 있다는 결론은 원인을 뜻하지 않습니다. 관측과 기대의 차이가 큰 칸부터 조사합니다."],
      },
    ],
  },
  {
    id: "power",
    title: "검정력·표본수 계획",
    summary: "시험·검사 전에 필요한 표본 수를 정합니다.",
    topics: [
      {
        id: "sample-size",
        title: "표본수 계획 (평균·비율)",
        path: ["분석 선택", "검정력·표본수 계획", "표본크기 계획"],
        to: "/analyses/power/two-sample-mean",
        purpose: "찾고 싶은 차이를 정한 뒤, 그 차이를 원하는 확률로 검출하는 데 필요한 표본 수를 계산합니다.",
        howTo: ["평균 비교는 검출할 차이와 표준편차를, 비율 비교는 두 비율을 입력합니다.", "유의수준(보통 0.05)과 검정력(보통 0.8)을 확인하고 실행합니다.", "그룹별·전체 필요 표본 수를 확인합니다."],
        terms: [
          { term: "검정력(1 − β)", meaning: "실제 차이가 있을 때 그 차이를 찾아낼 확률입니다." },
          { term: "효과 크기", meaning: "검출할 차이를 표준편차로 나눈 값입니다." },
          { term: "유의수준(α)", meaning: "차이가 없는데 있다고 판단할 위험의 상한입니다." },
        ],
        knowledge: ["필요 표본 수는 검출할 차이의 제곱에 반비례합니다. 차이를 절반으로 줄이면 약 4배가 필요합니다.", "표준편차는 과거 데이터에서 추정하고, 불확실하면 크게 잡는 편이 안전합니다."],
      },
    ],
  },
  {
    id: "regression",
    title: "회귀·예측",
    summary: "공정 변수(X)와 결과(Y)의 관계를 모델로 추정합니다.",
    topics: [
      {
        id: "linear-regression",
        title: "선형회귀 분석",
        path: ["분석 선택", "회귀·예측", "선형회귀 분석"],
        to: "/analyses/regression/linear",
        purpose: "연속형 결과(Y)와 하나 이상의 설명변수(X)의 선형 관계를 추정합니다.",
        howTo: ["Y 값과 X 변수(이름·값)를 입력하거나 작업표에서 열을 고릅니다.", "새 조건의 값을 알고 싶으면 '예측할 X 값'에 한 줄에 한 조건씩 넣습니다.", "실행 후 계수표, R², 잔차 표준오차, VIF, 예측값과 잔차 그래프를 확인합니다."],
        terms: [
          { term: "회귀계수", meaning: "다른 X가 같을 때 해당 X가 1 늘면 Y가 바뀌는 양입니다." },
          { term: "R²(결정계수)", meaning: "모델이 Y의 변동을 설명하는 비율입니다. 조정 R²는 변수 수를 감안합니다." },
          { term: "잔차", meaning: "실제 Y와 모델 예측값의 차이입니다." },
          { term: "VIF(분산팽창계수)", meaning: "설명변수끼리 얼마나 겹치는지 나타냅니다. 5~10 이상이면 계수 해석에 주의합니다." },
          { term: "예측구간", meaning: "그 X 조건에서 새로 측정할 값 하나가 들어올 범위입니다. 평균의 신뢰구간보다 넓고, 규격과 비교할 때 씁니다." },
        ],
        knowledge: ["회귀는 관측 범위 안에서만 믿을 수 있습니다. 범위 밖 예측(외삽)은 피합니다.", "운전 기록에서 얻은 관계는 상관일 수 있어 인과는 실험으로 확인합니다.", "잔차가 패턴 없이 흩어져야 모델 가정이 맞습니다."],
      },
    ],
  },
  {
    id: "msa",
    title: "측정시스템 분석(MSA)",
    summary: "측정값을 믿을 수 있는지 평가합니다.",
    topics: [
      {
        id: "gage-rr",
        title: "교차 Gage R&R",
        path: ["분석 선택", "분석 목적: 측정시스템 검증", "교차 Gage R&R"],
        to: "/analyses/msa/gage-rr",
        purpose: "모든 측정자가 같은 부품을 반복 측정한 데이터로 반복성·재현성·부품 간 변동을 분리합니다.",
        howTo: ["작업표에서 부품·작업자·측정값 열을 고르거나 CSV 형식으로 입력합니다.", "연구 변동 배수(보통 6)와 공차(선택)를 입력합니다.", "실행 후 %GRR, 분산성분, ndc와 ANOVA 표를 확인합니다."],
        terms: [
          { term: "반복성(Repeatability)", meaning: "같은 측정자가 같은 부품을 반복 측정할 때의 변동입니다. 장비 변동이라고도 합니다." },
          { term: "재현성(Reproducibility)", meaning: "측정자가 바뀔 때 생기는 변동입니다." },
          { term: "%GRR", meaning: "측정 오차(반복성+재현성)가 연구 변동에서 차지하는 비율입니다." },
          { term: "ndc(구별 범주 수)", meaning: "측정시스템이 부품을 몇 개의 구간으로 구별할 수 있는지 나타냅니다." },
          { term: "% Tolerance(P/T 비)", meaning: "측정 오차의 6σ가 공차(USL−LSL)에서 차지하는 비율입니다. 공차를 넣으면 계산합니다. 합부 판정용 계측기는 이 값을 봅니다." },
        ],
        knowledge: ["AIAG MSA 기준으로 %GRR 10% 미만은 수용, 10~30%는 조건부, 30% 초과는 부적합입니다. ndc는 5 이상을 권장합니다.", "부품을 규격 안쪽에서만 고르면 부품 간 변동이 작아져 %GRR이 과대평가됩니다.", "파괴검사처럼 측정자마다 다른 부품을 재면 중첩 Gage R&R을 씁니다."],
      },
    ],
  },
  {
    id: "capability",
    title: "공정능력",
    summary: "공정 산포와 중심을 규격과 비교합니다.",
    topics: [
      {
        id: "capability",
        title: "공정능력 분석",
        path: ["분석 선택", "분석 목적: 공정능력", "공정능력 분석"],
        to: "/analyses/capability",
        purpose: "측정값과 규격(LSL·USL)·목표값으로 Cp·Cpk·Pp·Ppk·Cpm과 예상 불량(ppm)을 계산합니다.",
        howTo: ["측정값, 하한·상한 규격, 목표값을 입력합니다.", "실행 후 지수 표와 규격선이 그려진 히스토그램을 확인합니다.", "입력 단계 경고(평균이 규격 밖 등)가 나오면 단위를 먼저 확인합니다."],
        terms: [
          { term: "LSL·USL", meaning: "규격 하한·상한입니다. 고객이나 설계가 정합니다." },
          { term: "Cp", meaning: "규격 폭 ÷ 6σ(군내). 중심 위치는 보지 않습니다." },
          { term: "Cpk", meaning: "평균에서 가까운 규격까지 거리 ÷ 3σ(군내). 중심 치우침을 반영합니다." },
          { term: "Pp·Ppk", meaning: "전체(장기) 표준편차로 계산한 공정성능 지수입니다." },
          { term: "Cpm", meaning: "목표값에서 벗어난 정도까지 반영한 지수입니다." },
          { term: "ppm", meaning: "백만 개당 예상 불량 수입니다." },
        ],
        knowledge: ["공정능력은 관리도로 안정성을 확인한 뒤에만 의미가 있습니다.", "Cpk 1.33은 평균에서 가까운 규격까지 4σ, 1.67은 5σ에 해당합니다.", "지수는 표본 추정치라 표본이 적으면 불확실성이 큽니다(50개에서 Cpk 95% 신뢰구간 약 ±0.3)."],
      },
    ],
  },
  {
    id: "spc",
    title: "관리도(SPC)",
    summary: "공정에 우연 원인만 있는지, 특별 원인이 생겼는지 감시합니다.",
    topics: [
      {
        id: "imr",
        title: "I-MR 관리도",
        path: ["통계적 공정관리(SPC)", "관리도", "계량형", "I-MR"],
        to: "/analyses/imr/new",
        purpose: "부분군을 만들기 어려운 개별 측정값과 인접 값의 이동범위를 감시합니다.",
        howTo: ["시간 순서대로 측정값을 입력합니다.", "규칙 세트(WECO·Nelson)를 고르고 실행합니다.", "관리도와 신호 표에서 어느 점이 어떤 규칙에 걸렸는지 확인합니다."],
        terms: [
          { term: "CL(중심선)", meaning: "공정 평균 위치입니다." },
          { term: "UCL·LCL", meaning: "관리 상한·하한입니다. 보통 중심선 ±3σ로, 공정 데이터에서 계산합니다." },
          { term: "MR(이동범위)", meaning: "연속한 두 값 차이의 절댓값입니다. 단기 산포 추정에 씁니다." },
          { term: "WECO·Nelson 규칙", meaning: "한계 안에서도 연속·추세 패턴으로 이상을 판단하는 규칙 묶음입니다." },
        ],
        knowledge: ["관리한계는 공정의 목소리, 규격은 고객의 목소리로 서로 다릅니다.", "우연만 있다면 8점 연속 한쪽에 설 확률은 약 0.8%라 평균 이동 신호로 봅니다.", "원인을 찾기 전에는 관리한계를 다시 계산하지 않습니다."],
      },
      {
        id: "xbar",
        title: "Xbar-R · Xbar-S 관리도",
        path: ["통계적 공정관리(SPC)", "관리도", "계량형", "Xbar-R"],
        to: "/analyses/spc/xbar-r",
        purpose: "부분군 평균과 범위(R) 또는 표준편차(S)를 함께 감시합니다.",
        howTo: ["부분군 하나를 한 줄에, 값은 공백으로 구분해 입력합니다.", "실행 후 평균 차트와 산포 차트를 따로 판독합니다.", "부분군 크기가 9 이상이면 Xbar-S 화면을 씁니다."],
        terms: [
          { term: "부분군", meaning: "짧은 시간에 같은 조건에서 함께 뽑은 시료 묶음입니다." },
          { term: "합리적 부분군", meaning: "부분군 안에는 우연 변동만 있도록 구성한 부분군입니다." },
          { term: "R·S", meaning: "부분군 안의 범위와 표준편차입니다." },
        ],
        knowledge: ["산포 차트를 먼저 봅니다. 산포가 불안정하면 평균 차트의 한계도 믿기 어렵습니다.", "서로 다른 라인을 한 부분군에 섞으면 R이 커져 한계가 넓어지고 신호를 놓칩니다."],
      },
      {
        id: "attribute",
        title: "계수형 관리도 (p·np·c·u·Laney)",
        path: ["통계적 공정관리(SPC)", "관리도", "계수형", "p"],
        to: "/analyses/spc/attribute?chart=p",
        purpose: "불량품 비율·개수(p·np)나 결점 수(c·u)를 감시합니다.",
        howTo: ["차트 종류를 고릅니다.", "부분군별 검사 수(또는 단위 수)와 불량·결점 수를 입력하고 실행합니다."],
        terms: [
          { term: "p 관리도", meaning: "불량률을 감시합니다. 검사 수가 달라도 쓸 수 있습니다." },
          { term: "np 관리도", meaning: "불량 개수를 감시합니다. 검사 수가 일정할 때 씁니다." },
          { term: "c·u 관리도", meaning: "결점 수(c), 단위당 결점 수(u)를 감시합니다." },
          { term: "Laney P′·U′", meaning: "표본이 매우 클 때 생기는 과산포를 보정한 관리도입니다." },
        ],
        knowledge: ["불량품(합·불)과 결점(한 제품에 여러 개 가능)은 다른 분포를 따릅니다.", "검사 수가 수천 개로 크면 일반 p 관리도의 한계가 너무 좁아져 매일 신호가 나옵니다."],
      },
      {
        id: "ewma-cusum",
        title: "EWMA · CUSUM 관리도",
        path: ["통계적 공정관리(SPC)", "관리도", "계량형", "EWMA"],
        to: "/analyses/spc/ewma",
        purpose: "목표 평균에서 작고 지속적인 이동을 일반 관리도보다 빨리 잡습니다.",
        howTo: ["목표값, 공정 표준편차(σ)와 값을 입력합니다.", "EWMA는 가중치 λ, CUSUM은 기준값 k와 결정 구간 h를 정합니다.", "실행 후 신호가 시작된 시점을 확인합니다."],
        terms: [
          { term: "EWMA", meaning: "최근 값에 더 큰 가중치(λ)를 주는 지수가중 이동평균입니다." },
          { term: "CUSUM", meaning: "목표에서 벗어난 양을 누적한 합입니다." },
          { term: "k·h", meaning: "CUSUM의 허용 편차(보통 0.5σ)와 신호 기준(보통 4~5σ)입니다." },
        ],
        knowledge: ["Shewhart 관리도는 3σ 이상의 큰 변화에 강하고 1σ 안팎의 작은 변화는 늦게 잡습니다.", "목표값과 σ는 안정 구간에서 정해 고정해야 변화가 한계 안에 숨지 않습니다."],
      },
    ],
  },
  {
    id: "quality-tools",
    title: "핵심 품질 도구",
    summary: "문제를 기록하고 원인을 좁히는 그래프 도구입니다.",
    topics: [
      {
        id: "histogram",
        title: "히스토그램",
        path: ["통계적 공정관리(SPC)", "핵심 품질 도구", "히스토그램"],
        to: "/spc/tools/histogram",
        purpose: "측정값 분포의 모양·중심·산포를 막대로 보여 줍니다.",
        howTo: ["측정값을 입력하거나 작업표 열을 고릅니다.", "구간 수를 조정해 모양을 확인합니다."],
        terms: [{ term: "구간(bin)", meaning: "값의 범위를 나눈 칸입니다. 너무 적거나 많으면 모양이 왜곡됩니다." }],
        knowledge: ["봉우리가 둘이면 서로 다른 조건(라인·금형)이 섞였을 가능성이 큽니다."],
      },
      {
        id: "stratification",
        title: "계층화 · 산점도",
        path: ["통계적 공정관리(SPC)", "핵심 품질 도구", "계층화"],
        to: "/spc/tools/stratification",
        purpose: "데이터를 기준별로 나눠 비교하고(계층화), 두 변수의 관계를 점으로 봅니다(산점도).",
        howTo: ["계층화는 그룹별 값을 입력하고 실행합니다.", "산점도는 X·Y 값을 같은 순서로 입력하고 실행합니다."],
        terms: [
          { term: "층별(계층화)", meaning: "사람·설비·자재·방법(4M) 같은 기준으로 데이터를 나누는 것입니다." },
          { term: "상관계수", meaning: "두 변수가 직선적으로 함께 움직이는 정도(−1~1)입니다." },
        ],
        knowledge: ["상관은 인과가 아닙니다. 산점도의 관계는 실험으로 확인합니다."],
      },
      {
        id: "pareto",
        title: "파레토 차트",
        path: ["통계적 공정관리(SPC)", "핵심 품질 도구", "파레토 차트"],
        to: "/spc/tools/pareto-chart",
        purpose: "분류별 건수나 비용을 큰 순서로 정렬하고 누적 비율을 보여 줍니다.",
        howTo: ["분류와 값을 입력하거나 체크시트에서 불러옵니다.", "지표 종류(빈도·비용·손실)와 기준 비율(보통 80%)을 정하고 실행합니다."],
        terms: [
          { term: "누적 비율", meaning: "큰 순서로 더해 간 값이 전체에서 차지하는 비율입니다." },
          { term: "핵심 소수(vital few)", meaning: "누적 기준 비율 안에 드는 상위 분류입니다." },
        ],
        knowledge: ["건수 순위와 비용 순위는 다를 수 있습니다. 두 기준으로 모두 그려 봅니다."],
      },
    ],
  },
  {
    id: "doe",
    title: "실험계획법(DOE)",
    summary: "요인을 계획적으로 바꿔 효과와 최적 조건을 찾습니다.",
    topics: [
      {
        id: "full-factorial",
        title: "완전요인 설계",
        path: ["실험계획법(DOE)", "설계 유형", "완전요인"],
        to: "/analyses/doe/full-factorial",
        purpose: "모든 요인 수준 조합을 실험해 주효과와 교호작용을 추정하고 최적 조건을 찾습니다.",
        howTo: ["요인 이름과 저·고 수준, 반복 수를 입력합니다.", "실행표 순서대로 응답을 입력하거나 작업표에서 불러옵니다.", "교호작용 차수와 목표(최대·최소·목표값)를 정하고 실행합니다.", "효과 표, 파레토, 최적 조건과 예측값을 확인합니다."],
        terms: [
          { term: "요인·수준", meaning: "실험에서 바꾸는 변수와 그 설정값입니다." },
          { term: "주효과", meaning: "한 요인을 저 수준에서 고 수준으로 바꿀 때 응답의 평균 변화입니다." },
          { term: "교호작용", meaning: "한 요인의 효과가 다른 요인의 수준에 따라 달라지는 것입니다." },
          { term: "적합결여(Lack of Fit)", meaning: "모델이 데이터를 충분히 설명하는지 보는 검정입니다. p가 크면 문제 없습니다." },
          { term: "무작위화", meaning: "실험 순서를 무작위로 해 시간에 따른 영향이 요인 효과에 섞이지 않게 하는 것입니다." },
        ],
        knowledge: ["2^k 설계는 k개 요인의 모든 주효과와 교호작용을 추정합니다.", "교호작용이 유의하면 주효과를 따로 해석하지 않습니다.", "중심점을 넣으면 곡률 여부를 확인할 수 있습니다. 곡면 추정은 중심합성·Box–Behnken 설계를 씁니다."],
      },
      {
        id: "response-optimizer",
        title: "다중 응답 최적화",
        path: ["실험계획법(DOE)", "최적화", "응답 최적화"],
        to: "/analyses/doe/response-optimizer",
        purpose: "한 설계에서 잰 여러 응답(예: CD 바이어스, 균일도, 선택비)을 목표·최대·최소 기준으로 함께 만족시키는 요인 조건을 찾습니다.",
        howTo: ["설계를 고릅니다: 2수준 완전요인은 직선·교호작용 모형, Box–Behnken·중심합성은 2차 반응표면 모형으로 찾습니다.", "요인 이름과 Low/High, 응답마다 표준 순서(무작위화 끔) 값과 목표·하한·상한·중요도를 넣습니다.", "실행 후 권장 설정, 응답별 예측과 만족도, 반응표면이면 응답별 R²·적합성 결여 p값을 확인합니다."],
        terms: [
          { term: "desirability(만족도)", meaning: "응답 하나가 목표에 얼마나 가까운지를 0~1로 바꾼 값입니다. 1이면 목표 달성, 0이면 허용 범위 밖입니다." },
          { term: "복합 desirability", meaning: "응답별 만족도를 중요도로 가중한 기하평균입니다. 하나라도 0이면 전체가 0입니다." },
          { term: "요인 탐색 제약", meaning: "설비 한계처럼 실제로 쓸 수 없는 범위를 빼고 찾도록 요인별 하한·상한을 줍니다." },
        ],
        knowledge: ["반응표면 최적화는 설계의 Low~High 상자 안에서만 찾습니다. 회전 가능 중심합성의 축점 바깥은 찾지 않습니다.", "모형 R²가 낮거나 적합성 결여가 유의한 응답은 예측을 그대로 믿지 말고 확인 실험 비중을 높입니다.", "찾은 조건은 확인 실험(예: 웨이퍼 몇 장의 분할 로트)으로 검증한 뒤 레시피에 반영합니다."],
      },
    ],
  },
  {
    id: "fmea",
    title: "FMEA",
    summary: "고장 모드와 위험을 평가하고 조치를 관리합니다.",
    topics: [
      {
        id: "fmea-study",
        title: "FMEA Study",
        path: ["고장 형태 및 영향 분석(FMEA)"],
        to: "/fmea",
        purpose: "공정·설계의 고장 모드, 영향, 원인과 관리 방법을 기록하고 위험을 평가해 조치를 revision 단위로 관리합니다.",
        howTo: ["새 Study를 만들거나 데모 PFMEA를 엽니다.", "7단계 카드(계획·구조·기능·고장·위험·최적화·문서화)에서 남은 항목을 채웁니다.", "고장 모드에 심각도·발생도·검출도를 매기고 조치를 등록한 뒤 검토를 요청합니다."],
        terms: [
          { term: "심각도(S)", meaning: "고장이 고객·안전에 주는 영향의 크기입니다." },
          { term: "발생도(O)", meaning: "원인이 발생할 가능성입니다." },
          { term: "검출도(D)", meaning: "고장이 고객에게 가기 전에 잡아낼 가능성입니다. 숫자가 클수록 못 잡습니다." },
          { term: "RPN", meaning: "S × O × D입니다." },
          { term: "AP(조치 우선순위)", meaning: "AIAG-VDA FMEA에서 S·O·D 조합으로 정하는 High·Medium·Low 우선순위입니다." },
        ],
        knowledge: ["RPN이 같아도 심각도가 높은 항목이 더 위험합니다. AIAG-VDA는 RPN 대신 AP를 씁니다.", "발생도는 공정능력(ppm), 검출도는 측정시스템과 관리도 운영 여부로 근거를 댈 수 있습니다."],
      },
    ],
  },
];

/** General terms that are not tied to one screen. */
export const generalTerms: ManualTerm[] = [
  { term: "DMAIC", meaning: "Define·Measure·Analyze·Improve·Control. 정의→측정→분석→개선→관리의 개선 절차입니다." },
  { term: "SPC", meaning: "Statistical Process Control. 관리도로 공정 변동을 감시하는 방법입니다." },
  { term: "MSA", meaning: "Measurement System Analysis. 측정시스템의 정확도와 정밀도를 평가합니다." },
  { term: "DOE", meaning: "Design of Experiments. 실험계획법입니다." },
  { term: "FMEA", meaning: "Failure Mode and Effects Analysis. 고장 형태와 영향 분석입니다." },
  { term: "CTQ", meaning: "Critical to Quality. 고객에게 중요한 핵심 품질 특성입니다." },
  { term: "4M", meaning: "Man·Machine·Material·Method. 사람·설비·자재·방법입니다." },
  { term: "우연 원인·특별 원인", meaning: "공정에 늘 있는 작은 변동의 원인과, 평소와 다른 사건으로 생긴 변동의 원인입니다." },
  { term: "1종 오류(α)", meaning: "실제로는 차이가 없는데 있다고 판단하는 오류입니다. 유의수준 0.05가 일반적입니다." },
  { term: "2종 오류(β)·검정력", meaning: "실제 차이를 놓치는 오류가 β, 차이를 잡아낼 확률 1 − β가 검정력입니다." },
];

export function findManualTopic(id: string | undefined): { section: ManualSection; topic: ManualTopic } | undefined {
  for (const section of manualSections) {
    const topic = section.topics.find((item) => item.id === id);
    if (topic) return { section, topic };
  }
  return undefined;
}
