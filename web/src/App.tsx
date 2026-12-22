import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { isAuthenticated } from "./auth";
import { AppShell } from "./components/AppShell";
import { ControlChartWorkspacePage } from "./pages/ControlChartWorkspacePage";
import { DashboardPage } from "./pages/DashboardPage";
import { DmaicControlWorkspacePage } from "./pages/DmaicControlWorkspacePage";
import { DmaicProjectOverviewPage } from "./pages/DmaicProjectOverviewPage";
import { DmaicSipocWorkspacePage } from "./pages/DmaicSipocWorkspacePage";
import { DmaicVoiceOfCustomerWorkspacePage } from "./pages/DmaicVoiceOfCustomerWorkspacePage";
import { LandingPage } from "./pages/LandingPage";

function lazyNamed(loader: () => Promise<Record<string, unknown>>, exportName: string) {
  return lazy(async () => ({ default: (await loader())[exportName] as ComponentType }));
}

const ImrSetupPage = lazyNamed(() => import("./pages/ImrSetupPage"), "ImrSetupPage");
const CapabilitySetupPage = lazyNamed(() => import("./pages/CapabilitySetupPage"), "CapabilitySetupPage");
const GageRrSetupPage = lazyNamed(() => import("./pages/GageRrSetupPage"), "GageRrSetupPage");
const NestedGageRrSetupPage = lazyNamed(() => import("./pages/NestedGageRrSetupPage"), "NestedGageRrSetupPage");
const AttributeAgreementSetupPage = lazyNamed(() => import("./pages/AttributeAgreementSetupPage"), "AttributeAgreementSetupPage");
const GageBiasLinearitySetupPage = lazyNamed(() => import("./pages/GageBiasLinearitySetupPage"), "GageBiasLinearitySetupPage");
const ResultPage = lazyNamed(() => import("./pages/ResultPage"), "ResultPage");
const FmeaListPage = lazyNamed(() => import("./pages/FmeaListPage"), "FmeaListPage");
const FmeaStudyPage = lazyNamed(() => import("./pages/FmeaStudyPage"), "FmeaStudyPage");
const DataPage = lazyNamed(() => import("./pages/DataPage"), "DataPage");
const WorksheetPage = lazyNamed(() => import("./pages/WorksheetPage"), "WorksheetPage");
const DoeSetupPage = lazyNamed(() => import("./pages/DoeSetupPage"), "DoeSetupPage");
const DoeOptimizerPage = lazyNamed(() => import("./pages/DoeOptimizerPage"), "DoeOptimizerPage");
const DoeFractionalSetupPage = lazyNamed(() => import("./pages/DoeFractionalSetupPage"), "DoeFractionalSetupPage");
const DoePlackettBurmanSetupPage = lazyNamed(() => import("./pages/DoePlackettBurmanSetupPage"), "DoePlackettBurmanSetupPage");
const DoeCentralCompositeSetupPage = lazyNamed(() => import("./pages/DoeCentralCompositeSetupPage"), "DoeCentralCompositeSetupPage");
const DoeBoxBehnkenSetupPage = lazyNamed(() => import("./pages/DoeBoxBehnkenSetupPage"), "DoeBoxBehnkenSetupPage");
const AttributeChartSetupPage = lazyNamed(() => import("./pages/AttributeChartSetupPage"), "AttributeChartSetupPage");
const XbarSSetupPage = lazyNamed(() => import("./pages/XbarSSetupPage"), "XbarSSetupPage");
const XbarRSetupPage = lazyNamed(() => import("./pages/XbarRSetupPage"), "XbarRSetupPage");
const EwmaSetupPage = lazyNamed(() => import("./pages/EwmaSetupPage"), "EwmaSetupPage");
const CusumSetupPage = lazyNamed(() => import("./pages/CusumSetupPage"), "CusumSetupPage");
const FeatureCatalogPage = lazyNamed(() => import("./pages/FeatureCatalogPage"), "FeatureCatalogPage");
const DoeWorkspacePage = lazyNamed(() => import("./pages/DoeWorkspacePage"), "DoeWorkspacePage");
const RareEventChartSetupPage = lazyNamed(() => import("./pages/RareEventChartSetupPage"), "RareEventChartSetupPage");
const MenuPreviewPage = lazyNamed(() => import("./pages/MenuPreviewPage"), "MenuPreviewPage");
const DeliveryProgressPage = lazyNamed(() => import("./pages/DeliveryProgressPage"), "DeliveryProgressPage");
const DmaicGuidePreviewPage = lazyNamed(() => import("./pages/DmaicGuidePreviewPage"), "DmaicGuidePreviewPage");
const DmaicDefineWorkspacePage = lazyNamed(() => import("./pages/DmaicDefineWorkspacePage"), "DmaicDefineWorkspacePage");
const DmaicStakeholderWorkspacePage = lazyNamed(() => import("./pages/DmaicStakeholderWorkspacePage"), "DmaicStakeholderWorkspacePage");
const DmaicProblemDefinitionWorkspacePage = lazyNamed(() => import("./pages/DmaicProblemDefinitionWorkspacePage"), "DmaicProblemDefinitionWorkspacePage");
const DmaicMeasureWorkspacePage = lazyNamed(() => import("./pages/DmaicMeasureWorkspacePage"), "DmaicMeasureWorkspacePage");
const DmaicRootCauseWorkspacePage = lazyNamed(() => import("./pages/DmaicRootCauseWorkspacePage"), "DmaicRootCauseWorkspacePage");
const DmaicSolutionSelectionWorkspacePage = lazyNamed(() => import("./pages/DmaicSolutionSelectionWorkspacePage"), "DmaicSolutionSelectionWorkspacePage");
const DmaicPilotPlanWorkspacePage = lazyNamed(() => import("./pages/DmaicPilotPlanWorkspacePage"), "DmaicPilotPlanWorkspacePage");
const DmaicCostBenefitWorkspacePage = lazyNamed(() => import("./pages/DmaicCostBenefitWorkspacePage"), "DmaicCostBenefitWorkspacePage");
const DmaicImplementationPlanWorkspacePage = lazyNamed(() => import("./pages/DmaicImplementationPlanWorkspacePage"), "DmaicImplementationPlanWorkspacePage");
const LearningResourcesPreviewPage = lazyNamed(() => import("./pages/LearningResourcesPreviewPage"), "LearningResourcesPreviewPage");
const SpcWorkspacePage = lazyNamed(() => import("./pages/SpcWorkspacePage"), "SpcWorkspacePage");
const SpcQualityToolPage = lazyNamed(() => import("./pages/SpcQualityToolPage"), "SpcQualityToolPage");
const HistogramToolPage = lazyNamed(() => import("./pages/SpcAnalysisToolPages"), "HistogramToolPage");
const StratificationToolPage = lazyNamed(() => import("./pages/SpcAnalysisToolPages"), "StratificationToolPage");
const ScatterToolPage = lazyNamed(() => import("./pages/SpcAnalysisToolPages"), "ScatterToolPage");
const CheckSheetWorkspacePage = lazyNamed(() => import("./pages/CheckSheetWorkspacePage"), "CheckSheetWorkspacePage");
const ParetoWorkspacePage = lazyNamed(() => import("./pages/ParetoWorkspacePage"), "ParetoWorkspacePage");
const FishboneWorkspacePage = lazyNamed(() => import("./pages/FishboneWorkspacePage"), "FishboneWorkspacePage");
const QualityDashboardPage = lazyNamed(() => import("./pages/QualityDashboardPage"), "QualityDashboardPage");
const DefectAnalysisPage = lazyNamed(() => import("./pages/DefectAnalysisPage"), "DefectAnalysisPage");
const AnalysisSelectionPage = lazyNamed(() => import("./pages/AnalysisSelectionPage"), "AnalysisSelectionPage");
const BasicAnalysisSetupPage = lazyNamed(() => import("./pages/BasicAnalysisSetupPage"), "BasicAnalysisSetupPage");
const CategoricalOlsSetupPage = lazyNamed(() => import("./pages/CategoricalOlsSetupPage"), "CategoricalOlsSetupPage");
const WelchTSetupPage = lazyNamed(() => import("./pages/WelchTSetupPage"), "WelchTSetupPage");
const MannWhitneySetupPage = lazyNamed(() => import("./pages/MannWhitneySetupPage"), "MannWhitneySetupPage");
const PairedTSetupPage = lazyNamed(() => import("./pages/PairedTSetupPage"), "PairedTSetupPage");
const WilcoxonSignedRankSetupPage = lazyNamed(() => import("./pages/WilcoxonSignedRankSetupPage"), "WilcoxonSignedRankSetupPage");
const ChiSquareSetupPage = lazyNamed(() => import("./pages/ChiSquareSetupPage"), "ChiSquareSetupPage");
const OneWayAnovaSetupPage = lazyNamed(() => import("./pages/OneWayAnovaSetupPage"), "OneWayAnovaSetupPage");
const PowerSetupPage = lazyNamed(() => import("./pages/PowerSetupPage"), "PowerSetupPage");
const TwoSampleProportionPowerPage = lazyNamed(() => import("./pages/TwoSampleProportionPowerPage"), "TwoSampleProportionPowerPage");
const OneSampleProportionPowerPage = lazyNamed(() => import("./pages/OneSampleProportionPowerPage"), "OneSampleProportionPowerPage");
const PairedMeanPowerPage = lazyNamed(() => import("./pages/PairedMeanPowerPage"), "PairedMeanPowerPage");
const OneWayAnovaPowerPage = lazyNamed(() => import("./pages/OneWayAnovaPowerPage"), "OneWayAnovaPowerPage");
const OneSampleTSetupPage = lazyNamed(() => import("./pages/OneSampleTSetupPage"), "OneSampleTSetupPage");
const OneSampleProportionPage = lazyNamed(() => import("./pages/OneSampleProportionPage"), "OneSampleProportionPage");
const PlaybookListPage = lazyNamed(() => import("./pages/PlaybookPages"), "PlaybookListPage");
const PlaybookDetailPage = lazyNamed(() => import("./pages/PlaybookPages"), "PlaybookDetailPage");
const ManualIndexPage = lazyNamed(() => import("./pages/ManualPages"), "ManualIndexPage");
const ManualTopicPage = lazyNamed(() => import("./pages/ManualPages"), "ManualTopicPage");
const ManualGlossaryPage = lazyNamed(() => import("./pages/ManualPages"), "ManualGlossaryPage");
const TwoSampleProportionPage = lazyNamed(() => import("./pages/TwoSampleProportionPage"), "TwoSampleProportionPage");

function ProtectedApp({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (!isAuthenticated()) return <Navigate to="/" replace state={{ from: location.pathname }} />;
  return <AppShell>{children}</AppShell>;
}

function WorkspaceRoutes() {
  return (
    <ProtectedApp>
      <Suspense fallback={<div className="route-loading" role="status">화면을 불러오는 중입니다.</div>}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/analyses" element={<AnalysisSelectionPage />} />
          <Route path="/analyses/normality" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/descriptive-statistics" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/linear" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/polynomial" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/interaction" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/stepwise" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/validation" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/best-subsets" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/regularized" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/categorical-ols" element={<CategoricalOlsSetupPage />} />
          <Route path="/analyses/regression/poisson" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/negative-binomial" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/regression/logistic" element={<BasicAnalysisSetupPage />} />
          <Route path="/analyses/hypothesis/independent-welch-t" element={<WelchTSetupPage />} />
          <Route path="/analyses/hypothesis/independent-tost-equivalence" element={<WelchTSetupPage />} />
          <Route path="/analyses/hypothesis/mann-whitney-u" element={<MannWhitneySetupPage />} />
          <Route path="/analyses/hypothesis/paired-t" element={<PairedTSetupPage />} />
          <Route path="/analyses/hypothesis/wilcoxon-signed-rank" element={<WilcoxonSignedRankSetupPage />} />
          <Route path="/analyses/hypothesis/chi-square-independence" element={<ChiSquareSetupPage />} />
          <Route path="/analyses/hypothesis/one-way-anova" element={<OneWayAnovaSetupPage />} />
          <Route path="/analyses/power/two-sample-mean" element={<PowerSetupPage />} />
          <Route path="/analyses/power/two-sample-proportion" element={<TwoSampleProportionPowerPage />} />
          <Route path="/analyses/power/one-sample-proportion" element={<OneSampleProportionPowerPage />} />
          <Route path="/analyses/power/paired-mean" element={<PairedMeanPowerPage />} />
          <Route path="/analyses/power/one-way-anova" element={<OneWayAnovaPowerPage />} />
          <Route path="/analyses/hypothesis/one-sample-t" element={<OneSampleTSetupPage />} />
          <Route path="/analyses/hypothesis/one-sample-proportion" element={<OneSampleProportionPage />} />
          <Route path="/analyses/hypothesis/two-sample-proportion" element={<TwoSampleProportionPage />} />
          <Route path="/analyses/hypothesis/kruskal-wallis" element={<OneWayAnovaSetupPage />} />
          <Route path="/analyses/imr/new" element={<ImrSetupPage />} />
        <Route path="/analyses/capability" element={<CapabilitySetupPage />} />
        <Route path="/analyses/msa/gage-rr" element={<GageRrSetupPage />} />
        <Route path="/analyses/msa/gage-rr-nested" element={<NestedGageRrSetupPage />} />
        <Route path="/analyses/msa/attribute-agreement" element={<AttributeAgreementSetupPage />} />
        <Route path="/analyses/msa/bias-linearity" element={<GageBiasLinearitySetupPage />} />
        <Route path="/analyses/spc/attribute" element={<AttributeChartSetupPage />} />
        <Route path="/analyses/spc/xbar-s" element={<XbarSSetupPage />} />
        <Route path="/analyses/spc/xbar-r" element={<XbarRSetupPage />} />
        <Route path="/analyses/spc/ewma" element={<EwmaSetupPage />} />
        <Route path="/analyses/spc/cusum" element={<CusumSetupPage />} />
        <Route path="/analyses/spc/rare-events" element={<RareEventChartSetupPage />} />
        <Route path="/analyses/doe/full-factorial" element={<DoeSetupPage />} />
        <Route path="/analyses/doe/fractional-factorial" element={<DoeFractionalSetupPage />} />
        <Route path="/analyses/doe/plackett-burman" element={<DoePlackettBurmanSetupPage />} />
        <Route path="/analyses/doe/central-composite" element={<DoeCentralCompositeSetupPage />} />
        <Route path="/analyses/doe/box-behnken" element={<DoeBoxBehnkenSetupPage />} />
        <Route path="/analyses/doe/response-optimizer" element={<DoeOptimizerPage />} />
        <Route path="/doe" element={<DoeWorkspacePage />} />
        <Route path="/spc" element={<SpcWorkspacePage />} />
        <Route path="/spc/control-charts" element={<ControlChartWorkspacePage />} />
        <Route path="/spc/tools/check-sheet" element={<CheckSheetWorkspacePage />} />
        <Route path="/spc/tools/pareto-chart" element={<ParetoWorkspacePage />} />
        <Route path="/spc/tools/fishbone" element={<FishboneWorkspacePage />} />
        <Route path="/spc/tools/histogram" element={<HistogramToolPage />} />
        <Route path="/spc/tools/stratification" element={<StratificationToolPage />} />
        <Route path="/spc/tools/scatter-diagram" element={<ScatterToolPage />} />
        <Route path="/spc/tools/:toolId" element={<SpcQualityToolPage />} />
        <Route path="/runs/:runId" element={<ResultPage />} />
        <Route path="/data" element={<DataPage />} />
        <Route path="/data/:worksheetId" element={<WorksheetPage />} />
        <Route path="/fmea" element={<FmeaListPage />} />
        <Route path="/fmea/:studyId" element={<FmeaStudyPage />} />
        <Route path="/quality" element={<QualityDashboardPage />} />
        <Route path="/defects" element={<DefectAnalysisPage />} />
        <Route path="/home" element={<MenuPreviewPage />} />
        <Route path="/home/progress" element={<DeliveryProgressPage />} />
        <Route path="/home/dmaic" element={<DmaicGuidePreviewPage />} />
        <Route path="/home/dmaic/project" element={<DmaicProjectOverviewPage />} />
        <Route path="/home/dmaic/define" element={<DmaicDefineWorkspacePage />} />
        <Route path="/home/dmaic/voc" element={<DmaicVoiceOfCustomerWorkspacePage />} />
        <Route path="/home/dmaic/sipoc" element={<DmaicSipocWorkspacePage />} />
        <Route path="/home/dmaic/stakeholders" element={<DmaicStakeholderWorkspacePage />} />
        <Route path="/home/dmaic/problem-definition" element={<DmaicProblemDefinitionWorkspacePage />} />
        <Route path="/home/dmaic/measure" element={<DmaicMeasureWorkspacePage />} />
        <Route path="/home/dmaic/analyze/root-causes" element={<DmaicRootCauseWorkspacePage />} />
        <Route path="/home/dmaic/improve/solution-selection" element={<DmaicSolutionSelectionWorkspacePage />} />
        <Route path="/home/dmaic/improve/pilot-plan" element={<DmaicPilotPlanWorkspacePage />} />
        <Route path="/home/dmaic/improve/cost-benefit" element={<DmaicCostBenefitWorkspacePage />} />
        <Route path="/home/dmaic/improve/implementation-plan" element={<DmaicImplementationPlanWorkspacePage />} />
        <Route path="/home/dmaic/control" element={<DmaicControlWorkspacePage />} />
        <Route path="/home/learning" element={<LearningResourcesPreviewPage />} />
        <Route path="/playbooks" element={<PlaybookListPage />} />
        <Route path="/playbooks/:playbookId" element={<PlaybookDetailPage />} />
        <Route path="/manual" element={<ManualIndexPage />} />
        <Route path="/manual/glossary" element={<ManualGlossaryPage />} />
        <Route path="/manual/:topicId" element={<ManualTopicPage />} />
        <Route path="/ui-preview" element={<Navigate to="/home" replace />} />
        <Route path="/ui-preview/dmaic" element={<Navigate to="/home/dmaic" replace />} />
        <Route path="/ui-preview/learning" element={<Navigate to="/home/learning" replace />} />
          <Route path="/catalog/:section" element={<FeatureCatalogPage />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Suspense>
    </ProtectedApp>
  );
}

export default function App() {
  return <Routes><Route path="/" element={isAuthenticated() ? <Navigate to="/home" replace /> : <LandingPage />} /><Route path="*" element={<WorkspaceRoutes />} /></Routes>;
}
