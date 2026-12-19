export type PaginatedRowsResult<T> = { data: T[] | null; error: unknown | null };

export async function loadAllRows<T>(
  fetchPage: (from: number, to: number) => Promise<{ data: T[] | null; error: unknown | null }>,
  pageSize = 1000,
): Promise<PaginatedRowsResult<T>> {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
    return { data: null, error: new Error("Page size must be between 1 and 1000.") };
  }

  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) return { data: null, error };

    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return { data: rows, error: null };
  }
}
