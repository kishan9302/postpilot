export function counts(rows: { status: string }[]) {
  const n = rows.length,
    published = rows.filter((p) => p.status === "published").length;
  return {
    total_posts: n,
    published_posts: published,
    remaining_posts: n - published,
    failed_posts: rows.filter((p) => p.status === "failed").length,
    progress_percentage: n ? Math.round((published * 100) / n) : 0,
  };
}
