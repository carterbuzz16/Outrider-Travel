import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { MARK } from "@/components/ui/Logo";
import { AMBASSADOR } from "@/lib/site-content";
import { FREE_TRIP_GOAL } from "@/lib/ambassador-program";

/*
 * The card for /ambassador, which travels by text message and group chat from
 * the Chptr pop-up. The page's hero photograph with its one line on it, the
 * same construction as the /waitlist card: vector mark, the vendored static
 * instances of Figtree, no network calls at build.
 *
 * Like the page, the photograph takes a single flat wash of deep espresso
 * rather than a gradient, and the headline breaks where the page's does.
 *
 * Friends rather than the ski ridge since 30 November 2026: the program is for
 * every trip, and a card can only show one picture, so it shows the people.
 * Since 1 December the page's own photograph, friends on the rocks above the
 * sea, in place of the candlelit dinner Carter found too stock.
 */

export const alt = "Travel for free. Become an Outrider Ambassador.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAPER = "#F2EFEA";
// Warm gray for the one short label, not club blue: the program runs every
// season, so the card stays off the Ski Club palette (Carter, 26 Oct 2026).
const WARM_GRAY = "#D7D2CB";

export default async function AmbassadorOpengraphImage() {
  const [medium, extrabold, photo] = await Promise.all([
    readFile(path.join(process.cwd(), "app/fonts/Figtree-Medium.ttf")),
    readFile(path.join(process.cwd(), "app/fonts/Figtree-ExtraBold.ttf")),
    readFile(path.join(process.cwd(), "public/images/people/friends-rocks-sea.jpg")),
  ]);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#2A2320" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori, not the DOM */}
        <img
          src={`data:image/jpeg;base64,${photo.toString("base64")}`}
          // 2400x1600 at the card's width, from just above the heads down to
          // the knees, so the four stand above the headline.
          width={1200}
          height={800}
          style={{ position: "absolute", top: -110, left: 0, width: 1200, height: 800, objectFit: "cover" }}
          alt=""
        />
        <div
          style={{
            // Satori ignores `inset`, so the box is spelled out.
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            display: "flex",
            background: "rgba(42,35,32,0.42)",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            padding: "56px 72px",
            fontFamily: "Brand",
            color: PAPER,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <svg width="62" height="53" viewBox={`0 0 ${MARK.w} ${MARK.h}`} fill={PAPER}>
              <path d={MARK.d} />
            </svg>
            <div style={{ display: "flex", fontSize: 21, letterSpacing: 3, color: WARM_GRAY }}>
              LIMITED SPOTS PER CAMPUS
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontFamily: "Brand Extrabold",
                fontWeight: 800,
                fontSize: 150,
                letterSpacing: 0,
                lineHeight: 0.88,
              }}
            >
              <div style={{ display: "flex" }}>TRAVEL</div>
              <div style={{ display: "flex" }}>FOR FREE</div>
            </div>
            <div style={{ display: "flex", marginTop: 30, fontSize: 30, maxWidth: 780, lineHeight: 1.3, letterSpacing: -0.3 }}>
              {/* The offer itself, the most useful thing a preview can say. */}
              {`${AMBASSADOR.perk(FREE_TRIP_GOAL)} ${AMBASSADOR.trips}`}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Brand", data: medium, style: "normal", weight: 500 },
        { name: "Brand Extrabold", data: extrabold, style: "normal", weight: 800 },
      ],
    },
  );
}
