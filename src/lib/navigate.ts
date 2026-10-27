// Kept in its own module so tests can stand in for a real page navigation.
export function navigateTo(url: string): void {
  window.location.assign(url);
}
