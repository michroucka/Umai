export const STEP_SLIDE_PX = 48;

// A swiped step leaves from where the finger let go, so it never moves back against the swipe.
export function stepExitX(direction: number, releasedAtX: number): number {
    const swipedDistance = Math.max(-direction * releasedAtX, 0);
    return -direction * (swipedDistance + STEP_SLIDE_PX);
}
