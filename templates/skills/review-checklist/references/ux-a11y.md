<!-- kit version 2026-12-01 -->

# UX and accessibility: detailed checkpoints

Functional UX, visual UX and accessibility checklist, WCAG 2.2 based and platform-neutral (web, and native mobile such as .NET MAUI). The grades follow `review-checklist`: a finding becomes MUST or SHOULD only when it breaks a requirement ID or demonstrably hinders the user. Add your requirement IDs to the lines.

## Touch targets and moving

- [ ] Measure the touch target in screen pixels, not in model units: interactive items and handles are at least 44 × 44 px at the smallest and largest zoom.
- [ ] Small control points (for example midpoints) have their own documented size and are thinned out when crowded.
- [ ] Selected item: solid accent frame. Item under the pointer: faint frame. Both differ from keyboard focus.
- [ ] A pinch that starts on an item zooms but does not move the item.
- [ ] Pointer capture and the platform's touch-action setting make sure a drag does not scroll the page on mobile.
- [ ] Enough distance between adjacent touch targets so that the wrong item is not selected.

## Keyboard and focus

- [ ] All buttons, menus and dialogs are reached and used with the keyboard, in logical order.
- [ ] Visible focus marker with contrast of at least 3:1 against the background.
- [ ] No keyboard trap. Dialogs move focus in and back, and Escape closes.
- [ ] Gesture-only surfaces are exempt from the WCAG target, but what can be done without a gesture is reachable with the keyboard.

## Alternative to dragging

- [ ] Every drag movement has an alternative without dragging (for example: tap the item, then tap where it should go).
- [ ] Where the alternative is an open question in the spec, no own alternative is invented.

## Motion, names and theme

- [ ] Animations and transitions are turned off or reduced under `prefers-reduced-motion: reduce`.
- [ ] Every meaningful graphic element has an accessible name (for example `<title>` or `aria-label`).
- [ ] Information is not conveyed by color alone (for example locked and unlocked points differ by filled and hollow).
- [ ] Light and dark theme follow the operating system and can be chosen manually.
- [ ] Contrast according to WCAG 2.2 AA: text 4.5:1, large text and UI components 3:1, in both themes.

## Functional UX

- [ ] The flow can be completed in as few steps as the criterion states. No new function beyond the requirements.
- [ ] Feedback on every action: selection, save status, errors.
- [ ] Empty state, loading and error exist and are understandable. A slow backend start shows status.
- [ ] Error messages say what happened and what the user can do.
- [ ] Works in portrait and landscape on mobile and tablet (WCAG 1.3.4).

## Visual UX

- [ ] Clear hierarchy: the most important thing in the flow is seen first.
- [ ] Body text readable on mobile (about 16 px), consistent spacing.
- [ ] Consistent with the rest of the app. Deviations are COULD unless they break a requirement.

## Priority on conflict

Accessibility > usability > visual design > consistency > novelty. Within the review as a whole, `implement` still applies: security > correctness and spec > accessibility and UX > maintainability > style.
