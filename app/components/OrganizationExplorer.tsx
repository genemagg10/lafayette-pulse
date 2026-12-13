"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ORG_TYPE_LABELS, type Organization, type OrgType } from "@/lib/types";
import { type OrgAffinityResponse } from "@/lib/civic-graph";
import { type CoStanceResponse } from "@/lib/stances";
import BoardTabs from "./BoardTabs";
import CoStanceMatrix from "./CoStanceMatrix";
import GraphLegend from "./graph/GraphLegend";
import FocusPanes, { type MobileStep } from "./FocusPanes";
import FootprintChip from "./FootprintChip";
import WhyLinkedPanel from "./WhyLinkedPanel";
import GraphRangeControl from "./GraphRangeControl";
import {
  resolveGraphRangeStop,
  sliceConnectedByFootprint,
  type GraphRangeStop,
} from "@/lib/graph-range";
import TenureMarks from "./TenureMarks";
import {
  DetailLink,
  DetailSection,
  IdentityHeader,
  StickyDetailChrome,
} from "./WhoDetailChrome";
import type { TenureStatus } from "@/lib/tenure";
import NetworkListDoor from "./NetworkListDoor";
import NetworkPreviewCard from "./NetworkPreviewCard";
import {
  ORGS_NETWORK_LIST_LABEL,
  orgNetworkPreviewLabel,
} from "@/lib/network-preview";
import type { RenderableEdge } from "./graph/CivicGraph";
import {
  MIXED_BOARDS_LABEL,
  clusterCauseOnStop,
  type ClusterCause,
} from "@/lib/cluster-cause";
import {
  buildWhyLinkedModel,
  toggleWhyLinkedEdge,
} from "@/lib/why-linked";

const CivicGraph = dynamic(() => import("./graph/CivicGraph"), { ssr: false });

const DIRECTORY_PAGE = 50;

const ORG_TYPES = Object.keys(ORG_TYPE_LABELS) as OrgType[];
type OrgTab = "directory" | "co-stance";

interface OrgMember {
  id: string;
  role: string | null;
  is_primary: boolean;
  tenure?: TenureStatus;
  is_current: boolean;
  appointed?: boolean;
  person: { id: string; full_name: string; photo_url: string | null; bio: string | null } | null;
}

interface OrgDetail extends Organization {
  members?: OrgMember[];
  seats?: {
    id: string;
    title: string;
    seat_type: string;
    holders: {
      id: string;
      tenure?: TenureStatus;
      is_current: boolean;
      person: { id: string; full_name: string } | null;
    }[];
  }[];
}

interface OrganizationExplorerProps {
  count: number | null;
  unavailable?: boolean;
  selectedOrgId?: string | null;
  onSelectOrg?: (id: string | null) => void;
  onSelectPerson?: (id: string) => void;
}

export default function OrganizationExplorer({
  count,
  unavailable,
  selectedOrgId,
  onSelectOrg,
  onSelectPerson,
}: OrganizationExplorerProps) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [orgType, setOrgType] = useState<OrgType | "">("");
  const [items, setItems] = useState<Organization[]>([]);
  const [total, setTotal] = useState<number | null>(count);
  const [listLoading, setListLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(selectedOrgId ?? null);
  const [detail, setDetail] = useState<OrgDetail | null>(null);
  const [affinity, setAffinity] = useState<OrgAffinityResponse | null>(null);
  const [affinityError, setAffinityError] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<RenderableEdge | null>(null);
  const [mixedCause, setMixedCause] = useState<ClusterCause | null>(null);
  const [tab, setTab] = useState<OrgTab>("directory");
  const [coActor, setCoActor] = useState<"organization" | "person">("organization");
  const [minShared, setMinShared] = useState(2);
  const [debouncedShared, setDebouncedShared] = useState(2);
  const [coStance, setCoStance] = useState<CoStanceResponse | null>(null);
  const [coStanceError, setCoStanceError] = useState<string | null>(null);
  const [coStanceLoading, setCoStanceLoading] = useState(false);
  const [mobileStep, setMobileStep] = useState<MobileStep>("list");
  const [rangeStop, setRangeStop] = useState<GraphRangeStop>("most");
  const selectedOrgIdRef = useRef(selectedOrgId);
  selectedOrgIdRef.current = selectedOrgId;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  useEffect(() => {
    if (selectedOrgId) setSelectedId(selectedOrgId);
  }, [selectedOrgId]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(0);
  }, [debounced, orgType]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedShared(minShared), 150);
    return () => clearTimeout(timer);
  }, [minShared]);

  useEffect(() => {
    let cancelled = false;
    const offset = page * DIRECTORY_PAGE;
    const params = new URLSearchParams({
      limit: String(DIRECTORY_PAGE),
      offset: String(offset),
      sort: "footprint",
    });
    if (debounced) params.set("q", debounced);
    if (orgType) params.set("org_type", orgType);
    if (offset === 0) setListLoading(true);
    setListError(null);
    fetch(`/api/organizations?${params.toString()}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        const nextItems: Organization[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : [];
        setItems((prev) => {
          if (offset === 0) return nextItems;
          const seen = new Set(prev.map((org) => org.id));
          return [...prev, ...nextItems.filter((org) => !seen.has(org.id))];
        });
        setTotal(typeof data?.total === "number" ? data.total : nextItems.length);
        setListLoading(false);
        setLoadingMore(false);
        if (offset !== 0) return;
        const fromParent = selectedOrgIdRef.current;
        const current = selectedIdRef.current;
        const keep =
          fromParent && nextItems.some((org) => org.id === fromParent)
            ? fromParent
            : current && nextItems.some((org) => org.id === current)
              ? current
              : null;
        setSelectedId(keep);
        if (!keep && fromParent) onSelectOrg?.(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setListError(err instanceof Error ? err.message : "Could not load organizations");
        if (offset === 0) setItems([]);
        setListLoading(false);
        setLoadingMore(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, orgType, page]);

  useEffect(() => {
    const params = new URLSearchParams({
      current_only: "true",
      min_jaccard: "0",
      min_shared: "1",
      limit_orgs: "200",
    });
    if (orgType) params.set("org_type", orgType);
    if (selectedId) params.set("focus_org", selectedId);
    fetch(`/api/graph/org-affinity?${params.toString()}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return data as OrgAffinityResponse;
      })
      .then((data) => {
        setAffinity(data);
        setAffinityError(null);
      })
      .catch((err) => setAffinityError(err.message));
  }, [orgType, selectedId]);

  useEffect(() => {
    if (tab !== "co-stance") return;
    const params = new URLSearchParams({
      actor: tab === "co-stance" && coActor === "person" ? "person" : "org",
      min_shared: String(debouncedShared),
      limit_actors: "40",
    });
    setCoStanceLoading(true);
    fetch(`/api/graph/co-stance?${params.toString()}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return data as CoStanceResponse;
      })
      .then((data) => {
        setCoStance(data);
        setCoStanceError(null);
      })
      .catch((err) => setCoStanceError(err.message))
      .finally(() => setCoStanceLoading(false));
  }, [tab, coActor, debouncedShared]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    fetch(`/api/organizations/${selectedId}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return data as OrgDetail;
      })
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [selectedId]);

  const connectedOrgs = useMemo(() => {
    if (!affinity) return [] as OrgAffinityResponse["nodes"];
    const linked = new Set<string>();
    for (const edge of affinity.edges) {
      linked.add(edge.source);
      linked.add(edge.target);
    }
    return affinity.nodes.filter((node) => linked.has(node.id));
  }, [affinity]);

  const connectedOrgCount = affinity?.connected_count ?? connectedOrgs.length;
  const activeOrgStop = resolveGraphRangeStop(rangeStop, connectedOrgCount);

  const { graphNodes, graphEdges } = useMemo(() => {
    if (!affinity) {
      return {
        graphNodes: [] as OrgAffinityResponse["nodes"],
        graphEdges: [] as RenderableEdge[],
      };
    }
    const sliced = selectedId
      ? { nodes: connectedOrgs, edges: affinity.edges }
      : sliceConnectedByFootprint(
          connectedOrgs,
          affinity.edges,
          activeOrgStop,
          { dropIsolates: true }
        );
    return {
      graphNodes: sliced.nodes,
      graphEdges: sliced.edges.map((edge) => ({
        source: edge.source,
        target: edge.target,
        kind: "membership" as const,
        shared: edge.shared,
        jaccard: edge.jaccard,
        shared_names: edge.shared_names,
        shared_entities: edge.shared_entities,
      })),
    };
  }, [affinity, connectedOrgs, selectedId, activeOrgStop]);

  useEffect(() => {
    if (!selectedEdge) return;
    const stillThere = graphEdges.some(
      (edge) =>
        (edge.source === selectedEdge.source && edge.target === selectedEdge.target) ||
        (edge.source === selectedEdge.target && edge.target === selectedEdge.source)
    );
    if (!stillThere) setSelectedEdge(null);
  }, [graphEdges, selectedEdge]);

  useEffect(() => {
    if (!mixedCause || selectedId) return;
    if (!clusterCauseOnStop(activeOrgStop, "organization")) {
      setMixedCause(null);
      return;
    }
    const ids = new Set(graphNodes.map((node) => node.id));
    if (mixedCause.memberIds.some((id) => !ids.has(id))) {
      setMixedCause(null);
    }
  }, [graphNodes, mixedCause, selectedId, activeOrgStop]);

  const whyLinkedModel = useMemo(() => {
    if (!selectedEdge) return null;
    return buildWhyLinkedModel(selectedEdge, [
      ...graphNodes.map((node) => ({
        id: node.id,
        label: node.label,
        kind: "organization" as const,
      })),
      ...(selectedEdge.shared_entities ?? []),
    ]);
  }, [selectedEdge, graphNodes]);

  const sharedBoardOrgs = useMemo(() => {
    if (!selectedId || !affinity) return [];
    return affinity.edges
      .filter((edge) => edge.source === selectedId || edge.target === selectedId)
      .map((edge) => {
        const otherId = edge.source === selectedId ? edge.target : edge.source;
        const node = affinity.nodes.find((row) => row.id === otherId);
        return {
          id: otherId,
          label: node?.label ?? "Organization",
          shared: edge.shared,
          names: edge.shared_names,
        };
      })
      .sort((a, b) => b.shared - a.shared || a.label.localeCompare(b.label));
  }, [affinity, selectedId]);

  const trulyEmpty =
    !listLoading && !listError && !debounced && !orgType && (count === 0 || total === 0);

  if (unavailable && (count == null || count === 0) && items.length === 0 && !listLoading) {
    return (
      <p className="text-sm font-body text-ink-muted">
        Organization directory is temporarily unavailable.
      </p>
    );
  }

  if (trulyEmpty) {
    return (
      <p className="text-sm font-body text-ink-muted">
        No organizations loaded yet. Apply the civic graph migrations, or the
        directory API may be unreachable.
      </p>
    );
  }

  const currentOnlyCount = (detail?.members ?? []).filter(
    (row) =>
      row.person && (row.tenure ? row.tenure === "current" : row.is_current)
  ).length;
  const currentMembers = (detail?.members ?? []).filter((row) => {
    if (!row.person) return false;
    if (row.tenure) return row.tenure !== "past";
    return row.is_current;
  });
  const currentSeats = detail?.seats ?? [];
  const listedOrg = items.find((org) => org.id === selectedId);

  const focusOrg = (id: string) => {
    setSelectedId(id);
    onSelectOrg?.(id);
    setMobileStep("detail");
  };

  const selectOrg = (id: string) => {
    if (selectedId === id) {
      clearOrg();
      return;
    }
    focusOrg(id);
  };

  const clearOrg = () => {
    setSelectedId(null);
    setDetail(null);
    setSelectedEdge(null);
    onSelectOrg?.(null);
  };

  const selectFromWhyLinked = (id: string, kind: "person" | "organization") => {
    if (kind === "organization") {
      focusOrg(id);
      return;
    }
    onSelectPerson?.(id);
  };

  const tabs = (
    <BoardTabs
      value={tab}
      onChange={setTab}
      ariaLabel="Organization views"
      options={[
        { id: "directory", label: "Directory" },
        { id: "co-stance", label: "Co-stance" },
      ]}
    />
  );

  if (tab === "co-stance") {
    return (
      <div className="h-full min-h-0 overflow-y-auto p-3 space-y-4">
        {tabs}
        <CoStanceMatrix
          data={coStance}
          loading={coStanceLoading}
          error={coStanceError}
          minShared={minShared}
          onMinShared={setMinShared}
          actor={coActor}
          onActor={setCoActor}
        />
      </div>
    );
  }

  const master = (
    <div className="space-y-3">
      {tabs}
      <div className="flex flex-col gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search organizations…"
          aria-label="Search organizations"
          className="w-full px-3 py-2 rounded-md border border-line-strong bg-surface font-body text-sm text-ink placeholder:text-forest-400 focus:outline-none focus:ring-2 focus:ring-forest-500/30 focus:border-forest-500"
        />
        <p className="text-[11px] font-body text-ink-muted">
          Ranked by board footprint
        </p>
        <NetworkListDoor
          label={ORGS_NETWORK_LIST_LABEL}
          onOpen={() => {
            clearOrg();
            setMobileStep("viz");
          }}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setOrgType("")}
          className={`px-2.5 py-1 rounded-full text-[11px] font-body border transition-colors ${
            orgType === ""
              ? "bg-forest-800 text-cream-50 border-forest-800"
              : "bg-surface text-forest-600 border-line-strong hover:bg-canvas"
          }`}
        >
          All
        </button>
        {ORG_TYPES.map((type) => {
          const active = orgType === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => setOrgType(active ? "" : type)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-body border transition-colors ${
                active
                  ? "bg-forest-800 text-cream-50 border-forest-800"
                  : "bg-surface text-forest-600 border-line-strong hover:bg-canvas"
              }`}
            >
              {ORG_TYPE_LABELS[type]}
            </button>
          );
        })}
      </div>
      {listLoading ? (
        <div className="space-y-2 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-surface-muted rounded-md" />
          ))}
        </div>
      ) : listError && items.length === 0 ? (
        <p className="text-sm font-body text-ink-muted">{listError}</p>
      ) : items.length === 0 ? (
        <p className="text-sm font-body text-ink-muted">
          No organizations match this search.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line">
          {items.map((org) => {
            const active = org.id === selectedId;
            return (
              <li key={org.id}>
                <button
                  type="button"
                  onClick={() => selectOrg(org.id)}
                  className={`w-full text-left px-3 py-2.5 transition-colors border-l-2 ${
                    active
                      ? "border-forest bg-forest-soft"
                      : "border-transparent hover:bg-canvas"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-heading font-semibold text-sm text-ink">
                      {org.name}
                    </span>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <FootprintChip
                        score={
                          org.footprint_score ??
                          org.current_member_count ??
                          org.member_count ??
                          0
                        }
                      />
                      <span className="text-[10px] uppercase tracking-wide text-ink-muted">
                        {ORG_TYPE_LABELS[org.org_type as OrgType] || org.org_type}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] font-body text-ink-muted mt-0.5">
                    {org.current_member_count ?? org.member_count ?? 0} current members
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {listError && items.length > 0 ? (
        <p className="text-sm font-body text-ink-muted">{listError}</p>
      ) : null}
      {total != null && items.length > 0 && items.length < total ? (
        <button
          type="button"
          onClick={() => {
            setLoadingMore(true);
            setPage((current) => current + 1);
          }}
          disabled={loadingMore}
          className="text-sm font-body text-accent underline hover:text-ink disabled:opacity-60"
        >
          {loadingMore
            ? "Loading…"
            : `Show more · ${items.length} of ${total}`}
        </button>
      ) : null}
    </div>
  );

  const detailPane = (
    <div className="space-y-3">
      {detail ? (
        <>
          <StickyDetailChrome>
            <IdentityHeader
              name={detail.name}
              subtitle={
                [
                  ORG_TYPE_LABELS[detail.org_type as OrgType] || detail.org_type,
                  `${detail.current_member_count ?? currentOnlyCount} current members`,
                ].join(" · ")
              }
              footprint={
                (listedOrg?.footprint_score ??
                  detail.footprint_score ??
                  detail.current_member_count ??
                  detail.member_count ??
                  currentOnlyCount) || null
              }
              website={detail.website}
              showAvatar={false}
            />
          </StickyDetailChrome>
          <NetworkPreviewCard
            door="org"
            label={orgNetworkPreviewLabel(detail.name)}
            onOpen={() => setMobileStep("viz")}
          />
        </>
      ) : (
        <p className="text-sm font-body text-ink-muted">
          Select an organization to focus the graph on it and its shared-membership
          neighbors.
        </p>
      )}
      {detail && (
        <div className="space-y-3">
          {detail.description && (
            <p className="text-[13px] font-body text-forest-600 leading-snug">
              {detail.description}
            </p>
          )}
          <DetailSection
            title="Formal seats"
            items={currentSeats}
            getKey={(seat) => seat.id}
            renderItem={(seat) => {
              const currentHolder = seat.holders.find(
                (row) =>
                  row.person &&
                  (row.tenure ? row.tenure === "current" : row.is_current)
              );
              const upcomingHolder = seat.holders.find(
                (row) => row.person && row.tenure === "upcoming"
              );
              const holder = currentHolder ?? upcomingHolder;
              return (
                <>
                  {seat.title}
                  <TenureMarks appointed={seat.seat_type === "appointed"} />
                  {holder?.person ? (
                    <>
                      {" · "}
                      <DetailLink onClick={() => onSelectPerson?.(holder.person!.id)}>
                        {holder.person.full_name}
                      </DetailLink>
                      {holder.tenure === "upcoming" ? " (upcoming)" : ""}
                    </>
                  ) : null}
                </>
              );
            }}
          />
          <DetailSection
            title="Shared boards"
            items={sharedBoardOrgs}
            getKey={(row) => row.id}
            renderItem={(row) => (
              <>
                <DetailLink onClick={() => selectOrg(row.id)}>{row.label}</DetailLink>
                {` · ${row.shared} shared`}
                {row.names.length > 0 ? ` (${row.names.slice(0, 3).join(", ")})` : ""}
              </>
            )}
          />
          <DetailSection
            title="Members"
            items={currentMembers}
            getKey={(row) => row.id}
            empty={
              <p className="text-[13px] font-body text-ink-muted">
                No current members recorded for this organization.
              </p>
            }
            renderItem={(row) => (
              <>
                <DetailLink
                  onClick={
                    row.person ? () => onSelectPerson?.(row.person!.id) : undefined
                  }
                >
                  {row.person?.full_name ?? "Member"}
                </DetailLink>
                {row.role ? ` · ${row.role}` : ""}
                <TenureMarks
                  appointed={row.appointed}
                  tenure={row.tenure}
                  isCurrent={row.is_current}
                />
              </>
            )}
          />
        </div>
      )}
    </div>
  );

  const vizPane = (
    <div className="flex flex-col h-full min-h-[420px] gap-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-heading font-semibold text-ink text-sm">
          Shared membership
        </h3>
        {selectedId && (
          <button
            type="button"
            onClick={clearOrg}
            className="text-[11px] font-body text-forest-700 underline hover:text-forest-900"
          >
            Clear focus
          </button>
        )}
      </div>
      <p className="text-xs font-body text-ink-muted">
        {selectedId
          ? `Focused on ${detail?.name ?? "this organization"} and organizations that share current members.`
          : "Overview of overlapping membership. Square size is current members, as area. Select an organization to focus the graph. This is not a political grouping."}
      </p>
      {!selectedId && affinity && (
        <GraphRangeControl
          stop={rangeStop}
          onChange={setRangeStop}
          connectedCount={connectedOrgCount}
          drawnCount={graphNodes.length}
        />
      )}
      {affinityError && (
        <p className="text-sm font-body text-ink-muted">{affinityError}</p>
      )}
      <div className="relative flex-1 min-h-[420px]">
        {!affinity && !affinityError ? (
          <div className="h-full min-h-[420px] bg-canvas animate-pulse" />
        ) : (
          <CivicGraph
            nodes={graphNodes.map((node) => ({
              id: node.id,
              kind: "organization" as const,
              label: node.label,
              org_type: node.org_type,
              member_count: node.member_count,
              footprint: node.footprint,
              size: node.size,
            }))}
            edges={graphEdges}
            centerId={selectedId}
            nameEveryNode
            selectedEdge={selectedEdge}
            showClusterCause={
              !selectedId && clusterCauseOnStop(activeOrgStop, "organization")
            }
            onClusterCauseClick={(cause) => {
              setSelectedEdge(null);
              if (cause.kind === "org") {
                setMixedCause(null);
                selectOrg(cause.orgId);
                return;
              }
              setMixedCause(cause);
            }}
            onNodeClick={(id) => {
              setSelectedEdge(null);
              setMixedCause(null);
              selectOrg(id);
            }}
            onEdgeClick={(edge) => {
              setMixedCause(null);
              setSelectedEdge((current) => toggleWhyLinkedEdge(current, edge));
            }}
            onStageClick={() => {
              setSelectedEdge(null);
              setMixedCause(null);
            }}
            heightClassName="h-full min-h-[420px]"
          />
        )}
        {whyLinkedModel && (
          <div className="absolute inset-x-3 bottom-3 z-20 max-h-[55%] lg:inset-x-auto lg:left-3 lg:top-3 lg:bottom-auto lg:w-[22rem] lg:max-h-[min(70%,24rem)]">
            <WhyLinkedPanel
              model={whyLinkedModel}
              variant="overlay"
              onClose={() => setSelectedEdge(null)}
              onSelectEntity={selectFromWhyLinked}
            />
          </div>
        )}
        {mixedCause &&
          !selectedId &&
          clusterCauseOnStop(activeOrgStop, "organization") && (
          <div className="absolute inset-x-3 bottom-3 z-20 max-h-[55%] lg:inset-x-auto lg:right-3 lg:left-auto lg:top-3 lg:bottom-auto lg:w-[18rem] lg:max-h-[min(70%,20rem)]">
            <div className="rounded-md border border-line bg-surface p-3 shadow-[0_8px_24px_rgba(26,36,32,0.1)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-heading font-semibold text-sm text-ink">
                    {MIXED_BOARDS_LABEL}
                  </h4>
                  <p className="text-xs font-body text-ink-muted mt-0.5">
                    Shared organizations
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMixedCause(null)}
                  className="text-sm font-body text-ink-muted hover:text-ink leading-none px-1"
                  aria-label="Close mixed boards"
                >
                  Close
                </button>
              </div>
              {mixedCause.topOrgs.length === 0 ? (
                <p className="text-sm font-body text-ink-muted mt-2">
                  No shared organization stands out.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {mixedCause.topOrgs.map((org) => {
                    const selectable = Boolean(org.id) && !org.id.startsWith("name:");
                    return (
                      <li key={org.id}>
                        {selectable ? (
                          <button
                            type="button"
                            onClick={() => {
                              setMixedCause(null);
                              selectOrg(org.id);
                            }}
                            className="font-heading font-semibold text-sm text-forest-700 underline hover:text-forest-900 text-left"
                          >
                            {org.label}
                          </button>
                        ) : (
                          <span className="font-heading font-semibold text-sm text-ink">
                            {org.label}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
      <GraphLegend
        affinity
        showSeats={false}
        nodes={graphNodes}
      />
    </div>
  );

  return (
    <FocusPanes
      master={master}
      viz={vizPane}
      detail={detailPane}
      vizLabel="Affinity"
      mobileStep={mobileStep}
      onMobileStep={setMobileStep}
      vizBackStep={selectedId ? "detail" : "list"}
      showOpenControl={false}
    />
  );
}

