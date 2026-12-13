import { ImageResponse } from "next/og";

export const alt = "Lafayette Pulse — civic dashboard for Lafayette, California";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          background: "#f7f6f2",
          color: "#1a2420",
          padding: "72px",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 112,
            height: 6,
            background: "#3d6b5a",
            marginBottom: 28,
          }}
        />
        <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -1.5 }}>
          Lafayette Pulse
        </div>
        <div style={{ fontSize: 30, color: "#5a675f", marginTop: 18 }}>
          Map, calendar, and who's who for Lafayette, California
        </div>
      </div>
    ),
    { ...size }
  );
}
