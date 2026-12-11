/** Visibility of the deadline configuration page; shared by its navigation and content. */
export function canAccessPrazo(role: string | null | undefined): boolean {
  return role === 'admin_master';
}