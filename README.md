# StatPro

전자 제조 현장의 제조·품질·연구개발 업무를 위한 로컬 우선 통계 분석 플랫폼입니다. 데이터, 분석 실행, 시각화, 결과 보고서, FMEA 조치와 승인 근거를 하나의 재현 가능한 작업 흐름으로 연결합니다.

## 배포 환경

| 구분 | 주소·구성 | 비고 |
| --- | --- | --- |
| 웹 UI | <https://statpro-mkax.vercel.app> | Vercel, `main` 병합 시 자동 배포 |
| API | Render 웹 서비스 `StatPro-api` (Singapore) | 무료 플랜, `main` 커밋 시 자동 배포 |
| 저장소 | API 컨테이너의 `/tmp/statpro-data` | 무료 플랜이라 재시작·재배포 때 저장 데이터가 초기화됨. 영구 디스크 전환은 PR #11에서 보류 중 |

무료 플랜 API는 한동안 요청이 없으면 잠들기 때문에, 첫 분석 실행은 30~60초 걸릴 수 있습니다. 로그인 화면에 안내된 개발·테스트 계정은 데모 확인용이며 운영 데이터에는 사용하지 마십시오.

## 현재 제품 기준선

- **실험계획법(DOE)**: 완전·일부 요인, 자동 생성식, 블록·foldover, Box–Behnken·중심합성·Plackett–Burman, 반응 분석, 제약 다중응답 최적화(2수준 요인설계와 Box–Behnken·중심합성 2차 반응표면 모두 지원)
- **통계적 공정관리(SPC)**: I-MR, Xbar-R, Xbar-S, EWMA, CUSUM, p/np/c/u, Laney P′/U′, 희귀사건 G/T, 정규·경험적 비정규 공정능력
- **측정시스템분석(MSA)**: 균형 교차·중첩 Gage R&R(비풀링 ANOVA F·p 판정, 반복성 분산의 정확 95% 신뢰구간, 공차 입력 시 % Tolerance), Attribute Agreement, Gage 편의·선형성
- **고장 형태 및 영향 분석(FMEA)**: 불변 개정, AIAG/VDA 7단계, 조치·재평가·검토·승인, 외부 Action Priority 정책, PFMEA–Control Plan 추적, SPC/MSA Run 연결
- **데이터·실행 관리**: UTF-8 CSV, 값 전용 XLSX, 평면 scalar Parquet, 지정 SQLite 일반 테이블 및 승인된 PostgreSQL 프로필의 고정 테이블 Dataset snapshot, 필터·정렬·열 선택·열 이름 변경·선택형 사칙연산 파생 열·단일 키 내부 조인·현재 revision CSV 내보내기를 갖춘 Worksheet, Analysis Run, ETag/낙관적 동시성, cursor paging, ResultBundle
- **기초 분석·검정력·결과 출력**: 단일/대응/독립 표본 t-검정(작업표 집단이 3개 이상이면 비교할 두 집단 선택), 등가성 검정(TOST), 단일/두 표본 비율 검정, 카이제곱 독립성 검정(행·열 각 2~10개 분할표, 작업표 두 범주 열 자동 집계), 비모수 검정, 분산분석(One-way ANOVA, 본페로니 보정 쌍별 평균 비교), Jarque–Bera 정규성 진단과 새 X 조건의 예측값·95% 예측구간을 내는 다중 예측변수 OLS 선형회귀 및 음이항(Negative Binomial)·정규화(Ridge/Lasso/ElasticNet) 회귀, 잔차 가정 진단을 지원합니다. 단일/대응/독립 평균 및 비율 비교, 일원 분산분석에 대한 사전 검정력·표본수 계획을 인라인으로 제공하며, 모든 Analysis Run의 읽기 전용 인쇄 보고서·JSON·CSV·Excel 호환 표를 제공합니다. OLS는 엔진이 산출한 적합값·잔차가 모두 있을 때 잔차–적합값 PNG·SVG와 전용 인쇄 보고서를 추가로 제공합니다.
- **품질 도구와 DMAIC 연결**: 체크 시트, 일반 파레토, 특성요인도, 홈 기반 DMAIC 작업 흐름과 학습 리소스
- **품질 대시보드**: 저장된 ResultBundle의 수치 경로를 불변 지표 스냅샷으로 연결하고 상태·담당·검토 주기·원본 Run 증거를 함께 표시
- **결함 분석**: 체크 시트 개정 근거 또는 수동 입력에서 범주별 결함·검사 기회·단위 손실·심각도를 기록하고 DPMO·손실·위험 우선순위를 불변 개정으로 보존
- **AI Copilot**: 오른쪽 보이기·감추기 대화 패널에서 현재 작업공간과 저장된 분석 실행·DMAIC 프로젝트 근거를 읽고, 검토된 Rulebase로 추천 도구·메뉴 경로·체크리스트·업무절차를 우선 안내. 대화에서 선택한 Workflow는 현재 단계 완료와 작업공간 이동으로 이어지며, 설정·결과·프로젝트 문서는 사용자가 해당 작업공간에서 별도로 저장함
- **분석 선택 도우미**: 판단 목적, 데이터 유형, 표본·기회 구조를 단계적으로 선택해 현재 실행 가능한 SPC·DOE·FMEA·DMAIC 작업공간과 필수 입력·사전 점검 항목을 제안
- **플레이북·사용설명서**: 상단 메뉴에서 업무 사례별 플레이북(`/playbooks`)과 화면별 사용설명서(`/manual`)를 따로 엽니다. 아래 [플레이북과 데모 데이터](#플레이북과-데모-데이터) 참고

승인된 PostgreSQL 가져오기는 `statpro-api --external-sql-profiles profiles.json`으로 시작합니다. 프로필은 `profile_id`, `host`, `port`, `database`, `user`, `credential_target`, `allowed_schema`, `allowed_table`과 선택 제한값만 포함하는 JSON 배열이며 암호 필드는 거부됩니다. 암호는 Windows Credential Manager의 Generic Credential(`credential_target`)에서만 읽고, API는 해당 프로필의 고정 테이블에 대한 제한된 `SELECT *`만 실행합니다. 실제 서버·TLS 인증서·읽기 전용 계정 검증은 각 운영 환경에서 별도로 수행해야 합니다.

## 플레이북과 데모 데이터

플레이북은 "질문 → 화면(메뉴 경로) → 데모 데이터 → 결과 → 의미 → 판단" 순서로 현장 사례를 따라 하는 실습 안내서입니다. 결과 수치는 데모 데이터를 실제 엔진으로 계산한 값이며, `tests/test_playbook_demo_results.py`가 같은 계산을 다시 해서 문서와 엔진이 어긋나지 않게 고정합니다.

| 코드 | 제목 | 사례 수 | 특징 |
| --- | --- | --- | --- |
| Playbook-01 | 현장 품질개선 플레이북 | 18 | DMAIC 단계별 측정·분석·개선·관리 |
| Playbook-02 | 현장 기초통계 활용 플레이북 | 10 | 수입검사·라인·교대 비교, 상관, 표본수 |
| Playbook-03 | 미니탭·SPSS 주요 기능과 업종별 SPC 플레이북 | 13 | 미니탭·SPSS 메뉴 대응표 23행, 사출·SMT·코팅·양조 등 |
| Playbook-04 | DOE 사용법과 업종별 실험 사례 플레이북 | 12 | 요인·선별·반응표면·최적화, 대응표 11행 |
| Playbook-05 | 반도체 에칭 라인 비즈니스·오퍼레이션 플레이북 | 15 | CD-SEM 계측 승인, 챔버 매칭, PM 주기, 레시피 최적화, PFMEA·비용 |

- **사용설명서**: 12개 영역 23개 주제로 화면별 사용법·용어·통계 지식을 정리했습니다(용어집 `/manual/glossary`).
- **데모 데이터셋 47종**: `작업표 및 데이터 → 분석별 데모 데이터`에서 불러오거나, 플레이북의 '작업표로 열기'·CSV 내려받기로 엽니다. 정의는 `web/src/demoData.ts`에 있습니다.

제품 웹 UI의 표준 흐름은 `홈(Home) → 작업공간(Workspace) → 작업 흐름(Workflow) → 데이터 입력(Input) → 분석 실행(Run) → 결과 검토(Review) → 결과 출력(Export)`입니다. 메뉴와 화면 표기는 한국어를 우선하고 필요한 경우 영어를 괄호로 병기합니다. 홈의 DOE·SPC·FMEA 카드에서 저장한 즐겨찾기는 상단 우측의 **즐겨찾기** 메뉴와 홈 바로가기 영역에 현재 브라우저별로 보존되어 즉시 작업공간을 열 수 있습니다.

## 빠른 시작

### 통계 코어와 CLI

```powershell
py -3.12 -m unittest discover -s tests -v
$env:PYTHONPATH = "src"
py -3.12 -m statpro.cli xbar-r --input samples\xbar-r.json
py -3.12 -m statpro.cli xbar-s --input samples\xbar-s.json
py -3.12 -m statpro.cli imr --input samples\imr-nist.json
py -3.12 -m statpro.cli ewma --input samples\ewma.json
py -3.12 -m statpro.cli cusum --input samples\cusum.json
py -3.12 -m statpro.cli p-chart --input samples\p-chart.json
py -3.12 -m statpro.cli doe-full-factorial --input samples\doe-full-factorial.json
py -3.12 -m statpro.cli doe-optimize-responses --input samples\doe-response-optimizer.json
py -3.12 -m statpro.cli gage-rr-crossed --input samples\gage-rr-crossed.json
```

### 로컬 API 및 웹 UI

```powershell
py -3.12 -m pip install -e ".[api]"
statpro-api --storage "D:\StatProData" --host 127.0.0.1 --port 8765

cd web
npm ci
npm run dev -- --host 127.0.0.1
```

### 공용 현장 PC의 Entra API 경계

공유 단말이나 공용 품질 데이터에서는 `--require-enterprise-auth`와 비밀이 없는 계정
마스터를 함께 사용합니다. 이 모드의 `/v1/*` 호출은 검증된 Entra Bearer 토큰이 없으면
거부되며, 토큰 역할과 로컬 계정 마스터의 교집합으로 조회·변경·내보내기·외부 SQL
가져오기를 분리합니다. 변경 요청의 `actor`는 검증된 사번과 일치해야 합니다.

```json
{
  "format": "statpro.enterprise-api-identities.v1",
  "configuration": {
    "tenant_id": "<Entra tenant ID>",
    "client_id": "<StatPro API application ID>",
    "policy_version": "2026-11-21",
    "required_authentication_method": "mfa",
    "user_id_claim": "employee_id",
    "roles_claim": "roles"
  },
  "identities": [
    {"user_id": "M15082", "assigned_roles": ["ROLE_RND_QA"], "active": true}
  ]
}
```

```powershell
# pip install -e ".[api,identity]"
statpro-api --storage "D:\StatProData" --enterprise-identities "D:\secure\statpro-enterprise-identities.json" --require-enterprise-auth
```

계정 마스터에는 암호·클라이언트 비밀·개인키를 넣지 않습니다. 조직의 IdP가 서명키
회전과 토큰 발급을 소유하며, 파일 ACL과 변경승인 절차는 별도로 적용해야 합니다.
또한 이 모드에서는 API가 시작된 저장소에 단일-작성자 잠금을 보유하므로, 같은
저장소를 두 번째 StatPro 프로세스로 열려는 시도는 거부됩니다. 공유 파일 서버·동시
다중 사용자 저장소는 지원 대상이 아니며 중앙 저장소 도입 전에는 사용하지 마십시오.
UNC 네트워크 저장소는 이 모드에서 기본 거부됩니다. 예외적으로 허용하려면
`--allow-network-storage`를 명시해야 하며, 이 옵션은 매핑 드라이브를 판별하지
않으므로 조직의 ACL·암호화·백업 검토를 대체하지 않습니다. 저장 경로는 반드시
`D:\StatProData`처럼 드라이브가 명시된 절대 경로여야 합니다.
운영 기준에서 BitLocker를 강제하려면 `--require-bitlocker`를 추가합니다. 이 옵션은
PowerShell의 `Get-BitLockerVolume`으로 보호 상태를 확인할 수 없거나 보호가 꺼진
볼륨에서 fail-closed로 서버 시작을 거부합니다.
엔터프라이즈 인증 모드에서는 Codex 같은 외부 Copilot 연결이 기본 거부됩니다.
조직의 데이터 반출 승인·DPA·프록시/egress 정책을 확인한 운영자만
`--allow-external-copilot`을 명시해 활성화할 수 있습니다.
엔터프라이즈 모드에서 성공한 변경·반출은 `api-audit-events` 원장에 요청 digest,
응답 ETag, 권한, 인증 사용자와 함께 해시 체인으로 남습니다. 원문 요청·측정값은
복제하지 않으며, `/v1/audit-ledger/verify`로 보존된 체인의 무결성을 점검합니다.
`identity.audit` 권한의 시스템 관리자는 `/v1/audit-ledger/export`에서 검증 결과와
해시 체인 이벤트를 보존용 JSON으로 내보낼 수 있습니다.

### AI Copilot의 선택적 생성형 AI 연결

기본 상태는 외부 호출이 비활성화되어 Rulebase만 사용합니다. 저장소 루트의 `.env.example`을 `.env`로 복사한 뒤, 키를 **채팅이나 Git에 올리지 말고 로컬 `.env`에만** 입력합니다.

```powershell
Copy-Item .env.example .env
```

```dotenv
STATPRO_COPILOT_CODEX_ENABLED=true
# 비우면 Codex가 구성한 기본 모델을 사용합니다.
STATPRO_COPILOT_CODEX_MODEL=
```

API는 `statpro-api` 실행 시 저장소 루트의 `.env`를 읽습니다. 다른 파일을 쓰려면 `statpro-api --env-file "D:\secure\statpro.env" ...`처럼 지정합니다. `.env`는 `.gitignore`로 제외되며, 이미 설정된 프로세스 환경 변수는 파일 값으로 덮어쓰지 않습니다. Rulebase 미일치 요청은 로컬 Codex Python SDK로 전달하며, Copilot은 `Sandbox.read_only`로만 스레드를 시작합니다. 따라서 Copilot은 파일·설정·분석 결과를 변경하지 않고 기존 JSON 가이드 계약의 답변만 받습니다. Rulebase가 일치한 질의는 모델로 전송하지 않으며, Codex SDK를 사용할 수 없으면 재시도와 분석 목적·데이터 구조·제약의 수동 입력을 안내합니다.

API 문서: <http://127.0.0.1:8765/docs> · 웹 UI: <http://127.0.0.1:5173>

주요 화면 경로는 `/home`, `/data`, `/doe`, `/spc`, `/fmea`, `/quality`, `/defects`, `/home/dmaic`, `/home/learning`, `/playbooks`, `/manual`입니다. `/api` 요청은 loopback API로 프록시됩니다.

## 결과와 내보내기

모든 분석은 입력 digest, 엔진 버전, 옵션, 경고, 공개 근거를 포함하는 `ResultBundle` 경계를 통과합니다. DOE는 결정론적 JSON·HTML·수식 없는 XLSX·UTF-8 CSV 표와 SVG 그래프가 포함된 ZIP 내보내기를 제공합니다. 모든 결과는 경로·값 단일 시트 SpreadsheetML Excel 호환 표를 제공하며 원래 계층 구조는 JSON으로 확인합니다. I-MR, Xbar-R, Xbar-S는 추가로 브라우저 인쇄용 HTML(PDF 저장 가능), 전용 SpreadsheetML Excel, 결합 PNG·접근 가능한 SVG를 제공합니다. EWMA·CUSUM·p/np/c/u·Laney P′/U′·희귀사건 G/T는 저장된 `ResultBundle` 차트 데이터로 단일 PNG·접근 가능한 SVG를 생성합니다. OLS는 저장된 `fitted_values` 표가 완전할 때만 잔차–적합값 PNG·접근 가능한 SVG와 같은 차트를 포함한 전용 브라우저 인쇄 보고서를 생성합니다. 모든 출력은 Run ID·입력 digest·엔진 버전을 함께 보존하며, 차트 화면은 핵심 수치, 관리한계, 이상 신호, 접근 가능한 대체 표, 다음 조치를 같은 결과 맥락에 표시합니다.

브라우저 인쇄 기반 PDF의 파일 생성·보관은 사용자의 브라우저 인쇄 대화상자가 담당합니다. I-MR, Xbar-R, Xbar-S 외 SPC 관리도의 전용 PDF·Excel 보고서와 공정능력·정규성의 전용 PNG·SVG, 조직별 규제/고객 템플릿은 기능별 지원 계약을 확인해야 하는 후속 범위입니다.

## 개발 및 검증

```powershell
# 백엔드 테스트 및 실행
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
uv pip install -e ".[api,test,identity,advanced]"
pytest

# OSS 정책 및 공급망 무결성 확인
python tools\oss_gate.py --check

# 프론트엔드 빌드 및 테스트
cd web
npm ci
npm run build
npm test
```

2026-12-23 기준(PR #17 병합 후)으로 Python 415개 단위·통합 테스트(`pytest`), 웹 195개 단위 테스트(`vitest`), TypeScript 타입 검사, Vite 프로덕션 빌드, OSS 공급망 게이트 검사(`oss_gate.py --check`), GitHub Actions의 브라우저 접근성 검사를 모두 통과했습니다. 이 기준선에는 Codex SDK 폴백 계약, 음이항·정규화 회귀, 인라인 검정력 계획, 엔터프라이즈 감사 원장 무결성 및 Windows DOE PDF 렌더링 회귀 검사가 포함됩니다.

차트 엔진은 제품 런타임에서 Recharts를 사용합니다. ECharts 6.1.0은 `web/benchmarks/chart-engines/`의 격리된 성능 비교에만 존재하며 제품 코드로 가져오지 않습니다. 근거는 [브라우저 벤치마크](docs/evidence/chart-engine-browser-benchmark.json), [번들 벤치마크](docs/evidence/chart-engine-bundle-benchmark.json)에 보존합니다.

## 설계 원칙

- 공개 통계 기준과 재현 가능한 fixture를 계산 근거로 사용합니다.
- 상용 제품의 바이너리 내부·전용 UI 자산·결정 테이블을 제품 코드에 복사하지 않습니다.
- 결측값은 명시적으로 보존하며 0으로 조용히 대체하지 않습니다.
- 관리한계와 규격한계를 별도 도메인 개념으로 유지합니다.
- 원본 입력, 변환, 옵션, 엔진 버전, 결과와 근거를 추적합니다.
- 외부 정책·IdP·승인 정보가 검증되지 않으면 확정 상태로 표시하지 않습니다.

## 문서 지도

- [요구사항 명세서(SRS)](docs/01.StatPro_SRS.md)
- [제품 기능·상세 명세서(PRD/FS)](docs/02.StatPro_PRD_FS.md)
- [정보구조도(IA)](docs/03.StatPro_IA.md)
- [와이어프레임](docs/04.StatPro_Wireframes.md)
- [UI 디자인 기준](docs/05.StatPro_UI_Design.md)
- [개발 스택·아키텍처](docs/06.StatPro_Development_Stack.md)
- [테스트 결과 보고서](docs/07.StatPro_Test_Report.md)
- [메뉴·화면 제안 및 상태](docs/08.StatPro_Menu_UI_Proposal.md)
- [오픈소스 거버넌스](docs/09.StatPro_OSS_Governance.md)
- [개발 로드맵 및 완료 기준](docs/11.StatPro_Development_Roadmap.md)
- [컨텍스트 맵](CONTEXT-MAP.md)
