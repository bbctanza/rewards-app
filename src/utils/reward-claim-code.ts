export function getRewardClaimCode(redemptionId: string) {
  return redemptionId.replace(/-/g, '').slice(0, 6).toUpperCase();
}
