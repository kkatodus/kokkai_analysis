/**
 * Privacy Policy Revision Date
 * 
 * This constant is the single source of truth for the privacy policy version.
 * Update this ONE location when publishing a new revision:
 * - Format: YYYY-MM-DD (ISO date)
 * - Used in: Stripe metadata, backend logic, and display (付則)
 * 
 * Ken: Set this to the actual publication date before merging to prd.
 */
export const PRIVACY_POLICY_REVISION_DATE: string = "2026-MM-DD";

/**
 * Formatted display date for the privacy policy revision line (付則).
 * Automatically derived from PRIVACY_POLICY_REVISION_DATE.
 */
export function getPrivacyPolicyDisplayDate(): string {
  const date = PRIVACY_POLICY_REVISION_DATE;
  if (date === "2026-MM-DD") {
    return "2026年MM月DD日改定";
  }
  
  // Parse YYYY-MM-DD format
  const [year, month, day] = date.split("-");
  return `${year}年${parseInt(month, 10)}月${parseInt(day, 10)}日改定`;
}
