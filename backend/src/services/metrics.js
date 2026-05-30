export function engagementRate({ likes = 0, comments = 0, views = 0 }) {
  if (!views) return 0;
  return Number((((likes + comments) / views) * 100).toFixed(2));
}
