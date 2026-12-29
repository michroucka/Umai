import { LEFT_CHOPSTICK, RIGHT_CHOPSTICK } from "@/components/brand/chopsticks";

// The bowl from public/brand/umai-compact.svg, inlined so it paints with the page: the done screen pops it in and
// recipes without a photo show it.
export function UmaiBowl({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 208 256" aria-hidden="true" className={className}>
            <path
                className="fill-rice"
                d="M17.56,182.37v-4.35c0,-9.2 -0.99,-15.48 -2.96,-18.86c-1.97,-3.38 -6.8,-5.44 -14.5,-6.19c0,-3.57 0.23,-7.23 0.7,-10.98c0.47,-3.75 1.45,-7.13 2.96,-10.14c13.89,0 25.85,-0.99 35.9,-2.96c9.44,-1.85 16.43,-3.83 20.97,-5.93c0.29,-0.13 0.57,-0.27 0.84,-0.41c3.19,1.31 5.58,3.43 7.18,6.33c1.6,2.91 2.39,6.8 2.39,11.68v53.76c0,13.72 10.6,24.85 23.67,24.85c12.59,0 22.89,-10.33 23.62,-23.36l39.57,-65.61c8.19,1.09 17.45,1.63 27.76,1.63c1.5,3 2.49,6.38 2.96,10.14c0.47,3.75 0.7,7.41 0.7,10.98c-7.7,0.75 -12.53,2.82 -14.5,6.19c-1.97,3.38 -2.96,9.67 -2.96,18.86v4.35c0,40.66 -34.55,73.63 -77.16,73.63c-42.61,0 -77.16,-32.96 -77.16,-73.63z"
            />
            <path className="fill-yuzu" d={LEFT_CHOPSTICK} />
            <path className="fill-yuzu" d={RIGHT_CHOPSTICK} />
        </svg>
    );
}
