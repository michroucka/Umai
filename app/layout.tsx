import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Serif_Display } from "next/font/google";
import "./globals.css";
import { ReactNode } from "react";

const dmSans = DM_Sans({
    variable: "--font-dm-sans",
    subsets: ["latin", "latin-ext"],
});

const dmSerifDisplay = DM_Serif_Display({
    variable: "--font-dm-serif-display",
    weight: "400",
    subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
    title: "Umai",
    description: "",
};

export const viewport: Viewport = {
    themeColor: "#1E211F",
    colorScheme: "dark",
    viewportFit: "cover",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: ReactNode;
}>) {
    return (
        <html lang="en" className={`dark ${dmSans.variable} ${dmSerifDisplay.variable} antialiased`}>
            <body className="">
                {/* iOS 26+ blurs the top ~40pt of an installed web app ("scroll edge effect"), smearing whatever
                    scrolls under the status bar. WebKit skips the blur and just extends the colour when an opaque,
                    full-width sticky element touches the top edge, so this strip in the page colour sits there and
                    the document (not an inner container) scrolls under it. Things that stick to the top start
                    below it, at var(--status-bar-strip). Same fix as pedicure-web PR #43. */}
                <div
                    aria-hidden
                    className="sticky top-0 z-40 h-(--status-bar-strip) bg-background print:hidden"
                    style={{ viewTransitionName: "status-bar-strip" }}
                />
                {children}
            </body>
        </html>
    );
}
