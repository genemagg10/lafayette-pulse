"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import lafayetteMark from "../public/lafayette-emblem.png";
import BackendBanner from "./components/BackendBanner";
import BoardRedirect from "./components/BoardRedirect";
import PulseHomeMap from "./components/PulseHomeMap";
import RidgeSpark from "./components/RidgeSpark";
import { useHealth } from "@/lib/use-health";
import { STATUS_STYLES, type ProjectStatus } from "@/lib/categories";
import {
  fetchCalendarItems,
  todayKeyPacific,
  upcomingWindow,
  type CalendarItem,
} from "@/lib/calendar-items";
import CancelledBadge from "./components/CancelledBadge";

function countLabel(n: number | null | undefined, unavailable?: boolean): string {
  if (unavailable) return "—";
  if (n == null) return "—";
  return String(n);
}

function meetingWhen(item: CalendarItem): string {
  const date = new Date(`${item.dayKey}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  if (item.timeLabel) return `${date} · ${item.timeLabel} PT`;
  return date;
}

interface HomeProject {
  id: number;
  title: string;
  status: ProjectStatus;
  location_name: string | null;
}

export default function Home() {
  const { health, freshness, backendDown } = useHealth();
  const [week, setWeek] = useState<CalendarItem[]>([]);
  const [weekError, setWeekError] = useState<string | null>(null);
  const [weekLoading, setWeekLoading] = useState(true);
  const [projects, setProjects] = useState<HomeProject[]>([]);
  const [projectsError, setProjectsError] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(true);

  useEffect(() => {
    const today = todayKeyPacific();
    const { until } = upcomingWindow(today);
    setWeekLoading(true);
    fetchCalendarItems({
      since: today,
      until,
      upcoming: true,
      limit: 40,
      preferEvents: true,
    })
      .then((items) => {
        setWeek(items.filter((item) => item.dayKey < until));
        setWeekError(null);
      })
      .catch((err) => {
        setWeek([]);
        setWeekError(err instanceof Error ? err.message : "Unavailable");
      })
      .finally(() => setWeekLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/projects?status=in_progress&limit=3")
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !Array.isArray(data)) throw new Error("unavailable");
        return data as HomeProject[];
      })
      .then((rows) => {
        if (!cancelled) {
          setProjects(rows.slice(0, 3));
          setProjectsError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProjects([]);
          setProjectsError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setProjectsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const unavailable = freshness.unavailable;
  const counts = [
    { label: "People", value: health?.counts.people ?? null, href: "/who?tab=people", mark: "oak" },
    { label: "Organizations", value: health?.counts.organizations ?? null, href: "/who?tab=orgs", mark: "gold" },
    { label: "Measures", value: health?.counts.measures ?? null, href: "/who?tab=measures", mark: "ink" },
    { label: "Candidates", value: health?.counts.candidacies ?? null, href: "/who?tab=candidates", mark: "ridge" },
  ] as const;

  const next = week.find((item) => !item.cancelled) ?? week[0] ?? null;
  const rest = week.filter((item) => item !== next).slice(0, 4);
  const weekCount = week.filter((item) => !item.cancelled).length;

  return (
    <div className="bg-canvas min-h-dvh">
      <BoardRedirect />

      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Image
            src={lafayetteMark}
            alt=""
            priority
            height={28}
            width={32}
            className="flex-shrink-0"
          />
          <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink tracking-tight whitespace-nowrap">
            Lafayette Pulse
          </h1>
        </div>
        <p className="flex-shrink min-w-0 text-[11px] sm:text-sm font-body text-ink-muted text-right leading-snug">
          {freshness.label}
        </p>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5">
        <p className="font-heading text-[1.65rem] sm:text-4xl font-bold text-ink tracking-tight leading-tight max-w-xl">
          What&apos;s happening in Lafayette.
        </p>
        <p className="mt-2 max-w-xl text-sm sm:text-base font-body text-ink-muted">
          Meetings, projects, and who&apos;s who, from the public record.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            href="/calendar"
            className="inline-flex items-center px-4 py-2 bg-ink text-canvas text-sm font-body"
          >
            See this week
          </Link>
          <Link
            href="/map"
            className="inline-flex items-center px-4 py-2 border border-line text-sm font-body text-ink hover:bg-surface"
          >
            Open the map
          </Link>
        </div>
      </div>

      <figure className="diablo-band">
        <img
          src="/diablo-skyline.svg"
          alt="Mount Diablo from downtown Lafayette: North Peak on the left, the higher main summit on the right, drawn from USGS elevation."
          width={1440}
          height={480}
          className="diablo-band__svg"
        />
        <RidgeSpark />
      </figure>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        {backendDown && (
          <div className="mt-4">
            <BackendBanner />
          </div>
        )}

        <section aria-label="This week" className="mt-6 grid gap-8 lg:grid-cols-3 lg:gap-10">
          <article>
            <h2 className="font-heading font-bold text-ink text-lg">Next meeting</h2>
            {weekLoading ? (
              <div className="mt-3 h-16 bg-surface-muted animate-pulse" />
            ) : weekError ? (
              <p className="mt-3 text-sm font-body text-ink-muted">
                Meetings are temporarily unavailable.
              </p>
            ) : !next ? (
              <p className="mt-3 text-sm font-body text-ink-muted">
                No meetings in the next seven days.
              </p>
            ) : (
              <Link href="/calendar" className="mt-3 block group">
                <p className="text-xs font-body text-ink-muted flex flex-wrap items-center gap-2">
                  <span className={next.cancelled ? "line-through" : undefined}>
                    {meetingWhen(next)}
                  </span>
                  {next.cancelled ? <CancelledBadge /> : null}
                </p>
                <p className="font-heading text-xl font-semibold text-ink mt-1 group-hover:underline">
                  {next.title}
                </p>
                {next.body ? (
                  <p className="mt-1 text-sm font-body text-ink-muted">{next.body}</p>
                ) : null}
              </Link>
            )}
          </article>

          <article>
            <h2 className="font-heading font-bold text-ink text-lg">
              {weekLoading || weekError
                ? "This week"
                : weekCount === 1
                  ? "1 meeting this week"
                  : `${weekCount} meetings this week`}
            </h2>
            {weekLoading ? (
              <div className="mt-3 h-16 bg-surface-muted animate-pulse" />
            ) : weekError ? (
              <p className="mt-3 text-sm font-body text-ink-muted">
                The week&apos;s list is temporarily unavailable.
              </p>
            ) : rest.length === 0 ? (
              <p className="mt-3 text-sm font-body text-ink-muted">
                {next ? "Nothing else scheduled in the next seven days." : "Nothing scheduled."}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {rest.map((item) => (
                  <li key={item.id}>
                    <Link href="/calendar" className="block py-2.5">
                      <p className="text-xs font-body text-ink-muted flex flex-wrap items-center gap-2">
                        <span className={item.cancelled ? "line-through" : undefined}>
                          {meetingWhen(item)}
                        </span>
                        {item.cancelled ? <CancelledBadge /> : null}
                      </p>
                      <p className={`font-heading font-semibold mt-0.5 ${item.cancelled ? "text-ink-muted" : "text-ink"}`}>
                        {item.title}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article>
            <h2 className="font-heading font-bold text-ink text-lg">In progress</h2>
            {projectsLoading ? (
              <div className="mt-3 h-16 bg-surface-muted animate-pulse" />
            ) : projectsError ? (
              <p className="mt-3 text-sm font-body text-ink-muted">
                Projects are temporarily unavailable.
              </p>
            ) : projects.length === 0 ? (
              <p className="mt-3 text-sm font-body text-ink-muted">
                No projects are marked in progress.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {projects.map((project) => (
                  <li key={project.id}>
                    <Link href={`/projects/${project.id}`} className="block py-2.5">
                      <p className="text-[11px] font-body uppercase tracking-wide text-ink-muted">
                        {STATUS_STYLES[project.status]?.label ?? project.status}
                      </p>
                      <p className="font-heading font-semibold text-ink mt-0.5">{project.title}</p>
                      {project.location_name ? (
                        <p className="text-xs font-body text-ink-muted mt-0.5">{project.location_name}</p>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/projects" className="inline-block mt-3 text-sm font-body text-accent underline">
              Project archive
            </Link>
          </article>
        </section>

        <section aria-label="Counts" className="mt-8 border-y border-line">
          <div className="grid grid-cols-2 sm:grid-cols-4">
            {counts.map((item) => (
              <CountCell
                key={item.label}
                href={item.href}
                label={item.label}
                value={countLabel(item.value, unavailable)}
                mark={item.mark}
              />
            ))}
          </div>
        </section>

        <nav aria-label="Sections" className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-body">
          <Link href="/calendar" className="underline text-ink">Calendar</Link>
          <Link href="/map" className="underline text-ink">Map</Link>
          <Link href="/projects" className="underline text-ink">Projects</Link>
          <Link href="/who?tab=people" className="underline text-ink">People</Link>
          <Link href="/who?tab=orgs" className="underline text-ink">Organizations</Link>
        </nav>

        <section className="mt-6" aria-label="Map">
          <Link
            href="/map"
            aria-label="Open map"
            className="relative block h-[min(42vh,420px)] min-h-[220px] overflow-hidden bg-canvas"
          >
            <div className="absolute inset-0 pointer-events-none">
              <PulseHomeMap />
            </div>
            <span className="absolute bottom-3 right-3 z-10 bg-surface border border-line px-3 py-1.5 text-xs font-body text-ink">
              Open map
            </span>
          </Link>
        </section>
      </div>
    </div>
  );
}

function CountCell({
  href,
  label,
  value,
  mark,
}: {
  href: string;
  label: string;
  value: string;
  mark: "oak" | "gold" | "ridge" | "ink";
}) {
  const markClass = {
    oak: "bg-oak",
    gold: "bg-gold",
    ridge: "bg-ridge",
    ink: "bg-ink",
  }[mark];

  return (
    <Link
      href={href}
      className="min-w-0 px-3 sm:px-5 py-3.5 hover:bg-surface/60 border-line max-sm:[&:nth-child(odd)]:border-r max-sm:[&:nth-child(-n+2)]:border-b sm:[&:not(:last-child)]:border-r"
    >
      <span className={`block w-8 h-[3px] mb-2 ${markClass}`} aria-hidden="true" />
      <p className="text-[10px] sm:text-[11px] font-body font-semibold uppercase tracking-wide sm:tracking-wider text-ink leading-tight">
        {label}
      </p>
      <p className="font-heading text-2xl sm:text-3xl font-bold text-ink mt-1 tabular-nums">
        {value}
      </p>
    </Link>
  );
}
