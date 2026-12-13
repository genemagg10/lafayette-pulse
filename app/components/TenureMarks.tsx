import { tenureSuffix, type TenureStatus } from "@/lib/tenure";

export default function TenureMarks({
  appointed = false,
  tenure,
  isCurrent,
}: {
  appointed?: boolean;
  tenure?: TenureStatus | null;
  isCurrent?: boolean;
}) {
  const suffix = tenureSuffix(tenure, isCurrent);
  if (!appointed && !suffix) return null;
  return (
    <>
      {appointed ? (
        <span className="ml-1.5 inline-block align-baseline rounded-full border border-line bg-surface-muted px-1.5 py-px text-[10px] font-body uppercase tracking-wide text-ink-muted">
          Appointed
        </span>
      ) : null}
      {suffix}
    </>
  );
}
