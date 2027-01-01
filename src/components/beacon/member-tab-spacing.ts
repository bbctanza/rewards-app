// Keep scrolling content and fixed actions clear of the floating member tabs.
export function memberTabBottom(bottomInset: number) {
  return Math.max(bottomInset + 4, 28);
}

export function memberTabClearance(bottomInset: number) {
  return memberTabBottom(bottomInset) + 64 + 24;
}
