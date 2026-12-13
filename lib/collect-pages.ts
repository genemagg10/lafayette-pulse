/** PostgREST returns at most this many rows per request on this project. */
export const POSTGREST_PAGE = 1000;

export interface PageError {
  message: string;
}

export interface PageResult<T> {
  data: T[] | null;
  error: PageError | null;
}

/**
 * Read every matching row, or one explicit page.
 * `limit: null` means "all rows", walked in POSTGREST_PAGE chunks up to hardCap.
 * `range` bounds are inclusive, matching supabase-js.
 */
export async function collectPages<T>(
  load: (from: number, to: number) => PromiseLike<PageResult<T>>,
  options: {
    offset?: number;
    limit?: number | null;
    hardCap?: number;
    pageSize?: number;
  } = {}
): Promise<PageResult<T>> {
  const hardCap = options.hardCap ?? 5000;
  const offset = options.offset ?? 0;
  const limit = options.limit ?? null;
  const pageSize = options.pageSize ?? POSTGREST_PAGE;

  if (limit != null) {
    const size = Math.min(Math.max(limit, 0), hardCap);
    if (size === 0) return { data: [], error: null };
    const { data, error } = await load(offset, offset + size - 1);
    if (error) return { data: null, error };
    return { data: data ?? [], error: null };
  }

  const rows: T[] = [];
  let from = offset;
  const endExclusive = offset + hardCap;
  for (;;) {
    const to = Math.min(from + pageSize - 1, endExclusive - 1);
    if (to < from) break;
    const { data, error } = await load(from, to);
    if (error) return { data: null, error };
    const batch = data ?? [];
    rows.push(...batch);
    const requested = to - from + 1;
    if (batch.length < requested) break;
    from = to + 1;
    if (from >= endExclusive) break;
  }
  return { data: rows, error: null };
}
