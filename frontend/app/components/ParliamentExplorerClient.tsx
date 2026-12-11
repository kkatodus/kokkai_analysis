"use client";

/**
 * Client Component wrapper for Parliament Explorer
 * Handles all interactive state and user actions
 * Receives initial data from Server Component
 */

import { Suspense, use, useState, useCallback, useEffect, useMemo, useRef } from "react";
import { track } from "@vercel/analytics";
import { buildHomeIndex, decodeRow } from "@/app/lib/memberSearch";

import { Header } from "@/app/components/layout/Header";
import { ResizableContainer } from "@/app/components/layout/ResizableContainer";
import { Card, CardHeader, Panel } from "@/app/components/shared/Card";
import { SegmentedControl } from "@/app/components/shared/Tabs";
import { Tooltip } from "@/app/components/shared/Tooltip";
import { ModalManager } from "@/app/components/modal/ModalManager";
import { IdeologicalScatterPlot } from "@/app/components/visualizations/IdeologicalScatterPlot";
import { JapanMap } from "@/app/components/visualizations/JapanMap";
import { DetailPane } from "@/app/components/features/DetailPane";
import { IssuePane } from "@/app/components/features/IssuePane";
import { HistoricalReprSearch } from "@/app/components/features/HistoricalReprSearch";
import { ModalProvider } from "@/app/lib/hooks/useModal";
import type { ParliamentMemberData, IdeologyData, AllParliamentMemberTableData, QualityAggregate } from "@/app/types";
import { SeatDistributionChart } from "@/app/components/visualizations/SeatDistributionCharts";
import { ProportionalReprList } from "@/app/components/visualizations/ProportionalReprList";
import { SpeechQualityBarList } from "@/app/components/visualizations/SpeechQualityBarList";
import { useModal } from "@/app/lib/hooks/useModal";
import { TUTORIAL_SEEN_KEY, TutorialContext } from "@/app/lib/hooks/useTutorial";
import { Tutorial } from "@/app/components/tutorial/Tutorial";
import { TOUR_SAMPLE, TOUR_STEPS, type DetailPanel, type TourActions, type TourState } from "@/app/components/tutorial/tutorialSteps";
import {
  DisclaimerPanel,
  DisclaimerToggleButton,
  IdeologyDisclaimerContent,
  SpeechQualityDisclaimerContent,
} from "@/app/components/shared/VisualizationDisclaimer";
import { ReturningVisitorDonationCard } from "@/app/components/shared/ReturningVisitorDonationCard";
import { useAnyOverlayOpen } from "@/app/components/shared/overlayStore";
import { PanelBoundary, PanelSlowNotice, PanelStatusProvider, usePanelStatus, useSettled } from "@/app/components/dashboard/panelState";
import { DetailPaneSkeleton, IdeologySkeleton, MapSkeleton, QualitySkeleton, SearchSkeleton, SeatsSkeleton } from "@/app/components/dashboard/Skeletons";
import { GuideHint, useGuideHints } from "@/app/components/dashboard/GuideHints";

/**
 * Every data source arrives as a promise (app/app/page.tsx no longer awaits them): each card resolves its own
 * with `use()` inside a PanelBoundary, so panels swap from skeleton to content one by one (mobile-guidance §4).
 */
interface ParliamentExplorerClientProps {
  parliamentMemberData: Promise<ParliamentMemberData>;
  votingDistrictGeoJsonData: Promise<any>;
  initialSelectedPersonId?: string | null;
  /** `/app?q=`: pre-fills the member search. */
  initialQuery?: string;
  ideologyData: Promise<IdeologyData>;
  allParliamentMemberTable: Promise<AllParliamentMemberTableData[]>;
  qualityAggregate: Promise<QualityAggregate | null>;
}

export function ParliamentExplorerClient(props: ParliamentExplorerClientProps) {
  return (
    <ModalProvider>
      <PanelStatusProvider>
        <ParliamentExplorerClientInner {...props} />
      </PanelStatusProvider>
    </ModalProvider>
  );
}

type Select = (id: string | null, meta?: { source?: string; queryLength?: number | null; topic?: string | null }) => void;

function SearchBody({
  table,
  members,
  initialQuery,
  selectedPersonId,
  onSelect,
}: {
  table: Promise<AllParliamentMemberTableData[]>;
  members: Promise<ParliamentMemberData>;
  initialQuery: string;
  selectedPersonId: string | null;
  onSelect: Select;
}) {
  const rows = use(table);
  // Sitting members' 院・会派・選挙区, so 「香川2」 or 「東京」 from the home search (?q=) also match here.
  // Not awaited with use(): the panel shows as soon as the name table is in, and districts join in when ready.
  const [memberData, setMemberData] = useState<ParliamentMemberData | null>(null);
  useEffect(() => {
    let alive = true;
    members.then((d) => alive && setMemberData(d), () => {});
    return () => {
      alive = false;
    };
  }, [members]);
  const index = useMemo(() => buildHomeIndex(rows, memberData).map(decodeRow), [rows, memberData]);
  return (
    <Panel className="relative">
      <HistoricalReprSearch
        allParliamentMemberTable={rows}
        memberIndex={index}
        initialQuery={initialQuery}
        selectedPersonId={selectedPersonId}
        onSelect={(id, meta) => onSelect(id, { source: "historical_search", queryLength: meta?.queryLength ?? null })}
      />
    </Panel>
  );
}

function IdeologyBody({
  ideology,
  showDisclaimer,
  selectedPersonId,
  onSelect,
  onTooltipShow,
  onTooltipHide,
}: {
  ideology: Promise<IdeologyData>;
  showDisclaimer: boolean;
  selectedPersonId: string | null;
  onSelect: Select;
  onTooltipShow: (data: { title: string; meta?: string; warning?: string }, x: number, y: number) => void;
  onTooltipHide: () => void;
}) {
  const ideologyData = use(ideology);
  return showDisclaimer ? (
    <DisclaimerPanel>
      <IdeologyDisclaimerContent ideologyData={ideologyData} />
    </DisclaimerPanel>
  ) : (
    <Panel className="relative">
      <IdeologicalScatterPlot
        ideologyData={ideologyData}
        selectedPersonId={selectedPersonId}
        onPoliticianSelect={(id, meta) => onSelect(id, { source: "ideology_scatter", topic: meta.topic })}
        onTooltipShow={onTooltipShow}
        onTooltipHide={onTooltipHide}
      />
    </Panel>
  );
}

function MapBody({
  members,
  geo,
  mapPane,
  selectedPersonId,
  onSelect,
  onTooltipShow,
  onTooltipHide,
}: {
  members: Promise<ParliamentMemberData>;
  geo: ParliamentExplorerClientProps["votingDistrictGeoJsonData"];
  mapPane: "districts" | "proportional";
  selectedPersonId: string | null;
  onSelect: Select;
  onTooltipShow: (data: { title: string; meta?: string; warning?: string }, x: number, y: number) => void;
  onTooltipHide: () => void;
}) {
  const parliamentMemberData = use(members);
  const votingDistrictGeoJsonData = use(geo);
  return (
    <Panel className="relative">
      {mapPane === "districts" ? (
        <JapanMap
          votingDistrictGeoJsonData={votingDistrictGeoJsonData as any}
          parliamentMemberData={parliamentMemberData}
          selectedPersonId={selectedPersonId}
          onPoliticianSelect={(id) => onSelect(id, { source: "district_map" })}
          onTooltipShow={onTooltipShow}
          onTooltipHide={onTooltipHide}
        />
      ) : (
        <ProportionalReprList parliamentMemberData={parliamentMemberData} onPoliticianSelect={(id) => onSelect(id, { source: "proportional_list" })} />
      )}
    </Panel>
  );
}

function QualityBody({
  quality,
  table,
  showDisclaimer,
  selectedPersonId,
  onSelect,
}: {
  quality: Promise<QualityAggregate | null>;
  table: Promise<AllParliamentMemberTableData[]>;
  showDisclaimer: boolean;
  selectedPersonId: string | null;
  onSelect: Select;
}) {
  const aggregate = use(quality);
  // a failed fetch resolves to null: throw so the panel's boundary shows PanelError and the panel is never
  // marked ready (no 評価 hint over an error)
  if (!aggregate) throw new Error("speech quality aggregate unavailable");
  const rows = useSettled(table);
  return showDisclaimer ? (
    <DisclaimerPanel>
      <SpeechQualityDisclaimerContent aggregate={aggregate} />
    </DisclaimerPanel>
  ) : (
    <Panel>
      <SpeechQualityBarList
        aggregate={aggregate}
        allParliamentMemberTable={rows}
        selectedPersonId={selectedPersonId}
        onSelectPersonId={(id) => onSelect(id, { source: "speech_quality_bars" })}
      />
    </Panel>
  );
}

function SeatsBody({ members, house }: { members: Promise<ParliamentMemberData>; house: "upper" | "lower" }) {
  const parliamentMemberData = use(members);
  return (
    <Panel>
      <SeatDistributionChart parliamentMemberData={parliamentMemberData} house={house} />
    </Panel>
  );
}

/** The DetailPane waits for its three sources; a failed one reads as null, as the pane already handles. */
function DetailPaneBody({
  table,
  quality,
  ideology,
  ...rest
}: Omit<React.ComponentProps<typeof DetailPane>, "allParliamentMemberTable" | "qualityAggregate" | "ideologyData"> & {
  table: Promise<AllParliamentMemberTableData[]>;
  quality: Promise<QualityAggregate | null>;
  ideology: Promise<IdeologyData>;
}) {
  const rows = useSettled(table);
  const aggregate = useSettled(quality);
  const ideologyData = useSettled(ideology);
  return <DetailPane {...rest} allParliamentMemberTable={rows} qualityAggregate={aggregate} ideologyData={ideologyData} />;
}

function ParliamentExplorerClientInner({
  parliamentMemberData,
  votingDistrictGeoJsonData,
  initialSelectedPersonId,
  initialQuery = "",
  ideologyData,
  allParliamentMemberTable,
  qualityAggregate,
}: ParliamentExplorerClientProps) {
  // Initialize state from server-provided initialSelectedId
  const [selectedPersonIdState, setSelectedPersonId] = useState<string | null>(initialSelectedPersonId ?? null);
  
  const [selectedIssueIdState, setSelectedIssueId] = useState<string | null>(null);
  const [selectedIssueSpeechIdState, setSelectedIssueSpeechId] = useState<string | null>(null);
  const [tooltipData, setTooltipData] = useState<{ title: string; meta?: string; warning?: string } | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [mapPane, setMapPane] = useState<"districts" | "proportional">("districts");
  const [showIdeologyDisclaimer, setShowIdeologyDisclaimer] = useState(false);
  const [showQualityDisclaimer, setShowQualityDisclaimer] = useState(false);
  const { currentModals, addModal } = useModal();

  // guided tour (specs/speech-quality-ui follow-up): state lives here so steps can drive the panes
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [detailPanel, setDetailPanel] = useState<DetailPanel | null>(null);
  const [panelRequest, setPanelRequest] = useState<{ panel: DetailPanel; nonce: number; topic?: string | null } | null>(null);

  // Keep local selection in sync with browser back/forward without triggering Next.js navigation.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const readFromUrl = () => new URLSearchParams(window.location.search).get("person_id");

    // On mount, prefer current URL (if present), else fall back to server-provided initial value.
    const initialFromUrl = readFromUrl();
    if (initialFromUrl !== null) setSelectedPersonId(initialFromUrl);
    else setSelectedPersonId(initialSelectedPersonId ?? null);

    const onPopState = () => {
      setSelectedPersonId(readFromUrl());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [initialSelectedPersonId]);

  // Use selectedId from state (synced with URL)
  // This must be declared before it's used in useMemo hooks
  const selectedPersonId = selectedPersonIdState;


  const handlePoliticianSelect = useCallback(
    (
      id: string | null,
      meta?: { source?: string; queryLength?: number | null; topic?: string | null }
    ) => {
      const source = meta?.source ?? "unknown";

      if (id) {
        track("SelectPolitician", {
          source,
          personId: id,
          queryLength: meta?.queryLength ?? null,
        });
        // Feed the shared "frequently searched" ranking (server-side, Upstash Redis).
        // Only count selections made from the search panel; fire-and-forget.
        if (source === "historical_search" && typeof window !== "undefined") {
          fetch("/api/popular-politicians", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ person_id: id }),
            keepalive: true,
          }).catch(() => {});
        }
      } else {
        track("ClosePoliticianDetail", { source });
      }

    // A click on the scatter plot came from a position: open on its explanation, the 立場 card for the
    // plot's topic (specs/stance-summaries-panel §6.4). Every other entry keeps the reset to 発言.
    if (id && source === "ideology_scatter") {
      setPanelRequest((r) => ({ panel: "stances", nonce: (r?.nonce ?? 0) + 1, topic: meta?.topic ?? null }));
    }

    // Update local state
    setSelectedPersonId(id);

    // Update URL for shareable links WITHOUT triggering an App Router navigation (which refetches RSC).
    // Use replaceState to avoid adding a history entry for every click.
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set("person_id", id);
      else url.searchParams.delete("person_id");
      window.history.replaceState({}, "", url.toString());
    }
    },
    []
  );

  const handleTooltipShow = useCallback(
    (data: { title: string; meta?: string; warning?: string }, x: number, y: number) => {
      setTooltipData(data);
      setTooltipPos({ x, y });
    },
    []
  );

  const handleTooltipHide = useCallback(() => {
    setTooltipData(null);
  }, []);

  const markTutorialSeen = () => {
    try {
      window.localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
    } catch {}
  };
  const startTutorial = useCallback(() => {
    setTourStep(0);
    markTutorialSeen();
  }, []);
  const stopTutorial = useCallback(() => {
    setTourStep(null);
    markTutorialSeen();
  }, []);
  const tutorialContext = useMemo(
    () => ({ active: tourStep !== null, start: startTutorial, stop: stopTutorial }),
    [tourStep, startTutorial, stopTutorial]
  );
  const tourState: TourState = {
    personOpen: selectedPersonId !== null,
    issueOpen: selectedIssueIdState !== null,
    detailPanel,
  };
  const tourActions: TourActions = {
    openSamplePerson: () => handlePoliticianSelect(TOUR_SAMPLE.personId, { source: "tutorial" }),
    closePerson: () => handlePoliticianSelect(null, { source: "tutorial" }),
    openSampleIssue: () => {
      setSelectedIssueId(TOUR_SAMPLE.issueId);
      setSelectedIssueSpeechId(TOUR_SAMPLE.speechId);
    },
    closeIssue: () => {
      setSelectedIssueId(null);
      setSelectedIssueSpeechId(null);
    },
    setDetailPanel: (panel) => setPanelRequest((r) => ({ panel, nonce: (r?.nonce ?? 0) + 1 })),
    openDonation: () => {
      track("OpenDonationModal", { location: "tutorial" });
      if (!currentModals.includes("donation")) addModal("donation");
    },
  };

  // Tour is now opt-in only via the ツアー button in the header - no auto-start

  // First-visit hints (mobile-guidance §5). Read the deep-link params before the effects below strip them:
  // a visit planned for the tour (?tour=1) or a modal (?open=) shows no hint.
  const [visitFlags] = useState(() => {
    if (typeof window === "undefined") return { tour: false, open: false, q: false };
    const p = new URLSearchParams(window.location.search);
    return { tour: p.get("tour") === "1", open: p.has("open"), q: Boolean(p.get("q")?.trim()) };
  });
  const panelStatus = usePanelStatus();
  const overlayOpen = useAnyOverlayOpen();
  const hints = useGuideHints({
    blocked:
      visitFlags.tour ||
      visitFlags.open ||
      visitFlags.q ||
      tourStep !== null ||
      selectedPersonId !== null ||
      selectedIssueIdState !== null ||
      currentModals.length > 0 ||
      overlayOpen,
    ready: {
      search: panelStatus.search === "ready",
      ideology: panelStatus.ideology === "ready",
      quality: panelStatus.quality === "ready",
    },
  });
  const { dismiss: dismissHint } = hints;

  // DashboardLoad (kept from specs/dashboard-loading): once every panel has settled, with how many failed
  const loadTracked = useRef(false);
  useEffect(() => {
    if (loadTracked.current) return;
    const values = Object.values(panelStatus);
    if (values.some((v) => v === "loading")) return;
    loadTracked.current = true;
    track("DashboardLoad", { overlay: "skeleton", failed: values.filter((v) => v === "error").length });
  }, [panelStatus]);

  // `/app?tour=1` (landing page CTA, specs/landing-page §4): start the tour and strip the param,
  // same pattern as `open=donate` below.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("tour") !== "1") return;
    url.searchParams.delete("tour");
    window.history.replaceState({}, "", url.toString());
    const t = window.setTimeout(() => {
      track("StartTutorial", { location: "url_param_tour=1" });
      startTutorial();
    }, 0);
    return () => window.clearTimeout(t);
  }, [startTutorial]);

  // ?open=donate URL param opens donation modal (e.g. from /payment-cancel)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);
    const open = url.searchParams.get("open");
    if (open === "donate") {
      if (!currentModals.includes("donation")) {
        track("OpenDonationModal", { location: "url_param_open=donate" });
        addModal("donation");
      }
      // Remove the query param to avoid re-opening on refresh.
      url.searchParams.delete("open");
      window.history.replaceState({}, "", url.toString());
    }
  }, [addModal, currentModals]);

  return (
    <TutorialContext.Provider value={tutorialContext}>
      <div className="min-h-screen bg-linear-to-b from-page to-surface p-4">
        {/* announced once while any panel is still a skeleton; focus is never moved */}
        <p role="status" className="sr-only">
          {Object.values(panelStatus).some((v) => v === "loading") ? "ダッシュボードを読み込み中" : ""}
        </p>
        <div className="w-full">
          <div className="flex flex-col gap-4">
            <Header />
            <ModalManager />
            <ReturningVisitorDonationCard
              onDonate={() => {
                track("OpenDonationModal", { location: "returning_visitor_card" });
                addModal("donation");
              }}
            />

          <ResizableContainer
            left={
              <>
                <div>
                <Card data-tour="search">
                  <CardHeader
                    title="議員を探す"
                    subtitle="漢字・かな表記で検索できます。クリックで選択します。"
                  />
                  <PanelSlowNotice panel="search" />
                  {/* focus, typing or a pick in the panel counts as using it (closes the search hint) */}
                  <div onFocusCapture={() => dismissHint("search", "use")} onInputCapture={() => dismissHint("search", "use")}>
                    <PanelBoundary panel="search" fallback={<SearchSkeleton />}>
                      <SearchBody
                        table={allParliamentMemberTable}
                        members={parliamentMemberData}
                        initialQuery={initialQuery}
                        selectedPersonId={selectedPersonId}
                        onSelect={(id, meta) => {
                          dismissHint("search", "use");
                          handlePoliticianSelect(id, meta);
                        }}
                      />
                    </PanelBoundary>
                  </div>
                  {/* from md up: inside the card, in flow */}
                  {hints.active === "search" && (
                    <GuideHint id="search" placement="flow" className="mt-3 max-md:hidden" onClose={() => dismissHint("search", "button")} />
                  )}
                </Card>
                {/* phones: under the card, in flow, so the 立場 card moves down instead of being covered */}
                {hints.active === "search" && (
                  <GuideHint id="search" placement="flow" className="mt-3 md:hidden" onClose={() => dismissHint("search", "button")} />
                )}
                </div>

                <Card data-tour="ideology-card">
                  <CardHeader
                    title="発言から見た、議員の立場"
                    subtitle="各点は議員を表しています。クリックすると詳細パネルが開きます。"
                    action={
                      <DisclaimerToggleButton
                        pressed={showIdeologyDisclaimer}
                        onClick={() => {
                          dismissHint("ideology", "use");
                          setShowIdeologyDisclaimer((v) => !v);
                        }}
                      />
                    }
                  />
                  <PanelSlowNotice panel="ideology" />
                  <PanelBoundary panel="ideology" fallback={<IdeologySkeleton />}>
                    <IdeologyBody
                      ideology={ideologyData}
                      showDisclaimer={showIdeologyDisclaimer}
                      selectedPersonId={selectedPersonId}
                      onSelect={(id, meta) => {
                        dismissHint("ideology", "use");
                        handlePoliticianSelect(id, meta);
                      }}
                      onTooltipShow={handleTooltipShow}
                      onTooltipHide={handleTooltipHide}
                    />
                  </PanelBoundary>
                  {hints.active === "ideology" && <GuideHint id="ideology" onClose={() => dismissHint("ideology", "button")} />}
                </Card>
                <Card data-tour="map-card">
                  <CardHeader
                    title="選挙区地図"
                    subtitle="選挙区を選択すると、その選挙区の議員が表示されます。"
                    action={
                      <SegmentedControl
                        label="地図の表示"
                        items={[
                          { value: "districts", label: "地図" },
                          { value: "proportional", label: "比例" },
                        ]}
                        value={mapPane}
                        onChange={(pane) => {
                          track("MapPaneChange", { pane });
                          setMapPane(pane);
                        }}
                      />
                    }
                  />
                  <PanelSlowNotice panel="map" />
                  <PanelBoundary panel="map" fallback={<MapSkeleton />}>
                    <MapBody
                      members={parliamentMemberData}
                      geo={votingDistrictGeoJsonData}
                      mapPane={mapPane}
                      selectedPersonId={selectedPersonId}
                      onSelect={handlePoliticianSelect}
                      onTooltipShow={handleTooltipShow}
                      onTooltipHide={handleTooltipHide}
                    />
                  </PanelBoundary>
                </Card>
              </>
            }
            right={
              <>
                <Card data-tour="quality-card">
                  <CardHeader
                    title="質問と答弁の評価"
                    subtitle="委員会での質問とそれへの答弁をひとまとまり（やり取り）として、何のための議論か・成果があったか・問題点があったかをAIが判定しています。クリックすると議員詳細が開きます。参考にする前に、必ず注意事項をご確認ください。"
                    action={
                      <DisclaimerToggleButton
                        pressed={showQualityDisclaimer}
                        onClick={() => {
                          dismissHint("quality", "use");
                          setShowQualityDisclaimer((v) => !v);
                        }}
                      />
                    }
                  />
                  <PanelSlowNotice panel="quality" />
                  <PanelBoundary panel="quality" fallback={<QualitySkeleton />}>
                    <QualityBody
                      quality={qualityAggregate}
                      table={allParliamentMemberTable}
                      showDisclaimer={showQualityDisclaimer}
                      selectedPersonId={selectedPersonId}
                      onSelect={(id, meta) => {
                        dismissHint("quality", "use");
                        handlePoliticianSelect(id, meta);
                      }}
                    />
                  </PanelBoundary>
                  {hints.active === "quality" && <GuideHint id="quality" onClose={() => dismissHint("quality", "button")} />}
                </Card>

                <Card data-tour="seats">
                  <CardHeader title="参議院 議席配分" subtitle="党派別（現職）" />
                  <PanelSlowNotice panel="seats_upper" />
                  <PanelBoundary panel="seats_upper" fallback={<SeatsSkeleton />}>
                    <SeatsBody members={parliamentMemberData} house="upper" />
                  </PanelBoundary>
                </Card>

                <Card>
                  <CardHeader title="衆議院 議席配分" subtitle="党派別（現職）" />
                  <PanelSlowNotice panel="seats_lower" />
                  <PanelBoundary panel="seats_lower" fallback={<SeatsSkeleton />}>
                    <SeatsBody members={parliamentMemberData} house="lower" />
                  </PanelBoundary>
                </Card>
              </>
            }
          />
          </div>
        </div>

      {/* With ?person_id= the pane's place shows a name bar + tabs skeleton until its data is in (never a dialog). */}
      <Suspense fallback={selectedPersonId !== null ? <DetailPaneSkeleton /> : null}>
        <DetailPaneBody
          personId={selectedPersonId ?? ""}
          isOpen={selectedPersonId !== null}
          onClose={() => handlePoliticianSelect(null, { source: "detail_pane_close" })}
          table={allParliamentMemberTable}
          quality={qualityAggregate}
          ideology={ideologyData}
          onOpenMethodology={() => {
            setShowIdeologyDisclaimer(true);
            document.querySelector('[data-tour="ideology-card"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          setSelectedIssueId={setSelectedIssueId}
          setSelectedIssueSpeechId={setSelectedIssueSpeechId}
          panelRequest={panelRequest}
          onPanelChange={setDetailPanel}
        />
      </Suspense>

      <IssuePane
        issueId={selectedIssueIdState ?? ""}
        isOpen={selectedIssueIdState !== null}
        initialSelectedSpeechId={selectedIssueSpeechIdState}
        onClose={() => {
          setSelectedIssueId(null);
          setSelectedIssueSpeechId(null);
        }}
      />

        <Tooltip data={tooltipData} x={tooltipPos.x} y={tooltipPos.y} />

        {/* the tour steps aside while a modal (donation, disclaimer) is open and resumes at the same step */}
        {tourStep !== null && currentModals.length === 0 && (
          <Tutorial
            steps={TOUR_STEPS}
            stepIndex={tourStep}
            state={tourState}
            actions={tourActions}
            onNext={() => setTourStep((i) => Math.min(TOUR_STEPS.length - 1, (i ?? 0) + 1))}
            onBack={() => setTourStep((i) => Math.max(0, (i ?? 0) - 1))}
            onSkip={() => {
              track("SkipTutorial", { step: TOUR_STEPS[tourStep]?.id ?? "" });
              stopTutorial();
            }}
            onFinish={() => {
              track("FinishTutorial", {});
              stopTutorial();
            }}
          />
        )}
      </div>
    </TutorialContext.Provider>
  );
}
