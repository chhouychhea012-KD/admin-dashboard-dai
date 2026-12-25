export function profileAvatarUrl(revision?: string): string | undefined {
  return revision ? "/api/v1/profile/avatar?v=" + encodeURIComponent(revision) : undefined;
}
