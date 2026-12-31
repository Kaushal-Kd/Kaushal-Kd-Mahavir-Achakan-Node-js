const MAX_PER_PAGE = 500;

/**
 * Fetch every page of a list endpoint and return it in the shape of a single response.
 * @param {(params: object) => Promise<{ data?: object[], meta?: { total_pages?: number } }>} fetchPage
 * @param {object} [params]
 */
export async function listAllPages(fetchPage, params = {}) {
  const first = await fetchPage({ ...params, page: 1, per_page: MAX_PER_PAGE });
  const totalPages = Number(first?.meta?.total_pages) || 1;
  if (totalPages <= 1) return first;
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetchPage({ ...params, page: i + 2, per_page: MAX_PER_PAGE })
    )
  );
  return { ...first, data: [first, ...rest].flatMap((res) => res?.data || []) };
}
