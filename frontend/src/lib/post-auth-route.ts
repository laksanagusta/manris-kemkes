export function getPostAuthRoute(_role: string, mustChangePassword: boolean): string {
  if (mustChangePassword) return "/change-password";
  return "/overview";
}
