# Mobile Donation Card Overlap Fix

## Issue Description

On mobile devices (viewport width < md breakpoint), the inline donation card at the bottom of the DetailPane was taking up fixed vertical space (approximately 100-120px with padding). Since the mobile DetailPane uses a bottom sheet layout with `h-[70dvh]`, this card reduced the available viewing area for the actual member detail content, making it appear as if the card was "covering" or "overlapping" the scrollable content area.

## Root Cause

The `InlineDonationCard` was positioned **outside** the scrollable content area in `DetailPane.tsx`:

```tsx
<div className="flex min-h-0 flex-1 flex-col p-4">
  <header /> {/* Fixed height */}
  <tabs /> {/* Fixed height */}
  
  {/* Scrollable content area - takes remaining flex space */}
  <div className="min-h-0 flex-1 overflow-hidden">
    ... panel content ...
  </div>
  
  {/* PROBLEM: This takes fixed space at bottom, reducing scrollable area */}
  <div className="mt-4 px-4 pb-4">
    <InlineDonationCard variant="compact" onDonate={onOpenDonation} />
  </div>
</div>
```

## Solution

Hide the donation card on mobile devices (< md breakpoint) by adding the `max-md:hidden` utility class:

```tsx
{/* Inline donation card: hidden on mobile to prevent overlap, shown on desktop */}
<div className="mt-4 px-4 pb-4 max-md:hidden">
  <InlineDonationCard variant="compact" onDonate={onOpenDonation} />
</div>
```

**Result:**
- **Mobile (< md):** Card is hidden, maximizing available space for member details
- **Desktop (>= md):** Card remains visible at the bottom of the DetailPane
- **Mobile fundraising:** Still covered by the `ReturningVisitorDonationCard` shown at the top of the main page for returning visitors (3+ visits on different days)

## Impact

- **Before:** On mobile, users had ~30-40% of the 70dvh pane height available for scrollable content
- **After:** On mobile, users have the full available height for content (minus header/tabs)
- **Desktop:** No change - donation card still visible at bottom
- **Fundraising:** Mobile users still see donation prompts via the returning visitor card

## Testing

To test on mobile viewports:
1. Open dev server: `npm run dev` in `frontend/`
2. Open browser DevTools and set mobile viewport (375x812 or 390x844)
3. Set mobile user agent
4. Navigate to `/app` and select a politician
5. Verify that the detail pane content is fully scrollable without a fixed card at the bottom
6. On desktop viewport (>= 768px), verify the donation card is visible at the bottom

## Alternative Solutions Considered

1. **Move card into scrollable area:** Would require modifying each individual panel component (PersonStancePanel, PersonQualityPanel, SpeechRecordCard, ElectionHistoryCard) to avoid nested scroll containers
2. **Collapsed chip that expands:** More complex UX and implementation
3. **Floating card with dismiss:** Would still overlay content, violating the no-overlay requirement

The chosen solution (hide on mobile) is the simplest, safest, and most maintainable approach that meets all requirements.
