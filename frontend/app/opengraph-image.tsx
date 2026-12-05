import { ImageResponse } from "next/og";

import { site } from "@/content/landing";

export const alt = "DocuProof — Prove every document is real.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const verticalLines = Array.from({ length: 19 }, (_, index) => (index + 1) * 64);
const horizontalLines = Array.from({ length: 10 }, (_, index) => (index + 1) * 64);

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          backgroundColor: "#060b18",
          color: "#e9eff8",
        }}
      >
        {verticalLines.map((left) => (
          <div
            key={`v-${left}`}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left,
              width: 1,
              display: "flex",
              backgroundColor: "rgba(148,163,184,0.1)",
            }}
          />
        ))}
        {horizontalLines.map((top) => (
          <div
            key={`h-${top}`}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top,
              height: 1,
              display: "flex",
              backgroundColor: "rgba(148,163,184,0.1)",
            }}
          />
        ))}
        <div
          style={{
            position: "absolute",
            top: -180,
            right: -80,
            width: 720,
            height: 720,
            display: "flex",
            borderRadius: 999,
            backgroundImage:
              "radial-gradient(circle, rgba(45,212,191,0.22) 0%, rgba(45,212,191,0) 68%)",
          }}
        />

        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "58px 64px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 50,
                height: 50,
                borderRadius: 14,
                border: "1px solid rgba(45,212,191,0.35)",
                backgroundColor: "rgba(45,212,191,0.12)",
                color: "#5eead4",
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              DP
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  display: "flex",
                  fontSize: 26,
                  fontWeight: 700,
                  letterSpacing: -0.4,
                }}
              >
                {site.name}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: 13,
                  letterSpacing: 3,
                  color: "#9fb0c5",
                  marginTop: 2,
                }}
              >
                BY {site.team.toUpperCase()}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              maxWidth: 720,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                fontSize: 15,
                letterSpacing: 2.5,
                color: "#2dd4bf",
                fontWeight: 600,
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  display: "flex",
                  backgroundColor: "#2dd4bf",
                }}
              />
              CRYPTOGRAPHIC DOCUMENT AUTHENTICATION
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                marginTop: 22,
                fontSize: 74,
                lineHeight: 1.02,
                fontWeight: 700,
                letterSpacing: -2.8,
              }}
            >
              <div style={{ display: "flex" }}>Prove every document</div>
              <div style={{ display: "flex" }}>
                <div style={{ display: "flex" }}>is&nbsp;</div>
                <div style={{ display: "flex", color: "#5eead4" }}>real.</div>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 24,
                fontSize: 24,
                lineHeight: 1.45,
                color: "#9fb0c5",
                maxWidth: 620,
              }}
            >
              Issue certificates with a cryptographic seal. Verify any copy in
              seconds. Edited documents fail automatically.
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 30 }}>
              {["Ed25519", "SHA-256 manifests", "QR seal"].map((label) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "8px 14px",
                    borderRadius: 999,
                    border: "1px solid rgba(148,163,184,0.22)",
                    backgroundColor: "rgba(255,255,255,0.04)",
                    color: "#cbd6e6",
                    fontSize: 15,
                    fontWeight: 500,
                  }}
                >
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              color: "#7f91a8",
              fontSize: 14,
            }}
          >
            <div style={{ display: "flex" }}>
              {site.team} · {site.hackathon}
            </div>
            <div style={{ display: "flex", color: "#9fb0c5" }}>
              {site.siteUrl.replace(/^https?:\/\//, "")}
            </div>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            top: 118,
            right: 56,
            width: 340,
            height: 372,
            display: "flex",
            flexDirection: "column",
            borderRadius: 20,
            backgroundColor: "#fbfaf6",
            color: "#0b1220",
            padding: 24,
            transform: "rotate(3deg)",
            boxShadow: "0 40px 90px -30px rgba(0,0,0,0.8)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 10,
              letterSpacing: 1.6,
              color: "#475569",
              borderBottom: "1px solid rgba(15,23,42,0.12)",
              paddingBottom: 12,
            }}
          >
            <div style={{ display: "flex", fontWeight: 700, color: "#0f172a" }}>
              NORTHFIELD UNIVERSITY
            </div>
            <div style={{ display: "flex" }}>REGISTRAR</div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginTop: 20,
            }}
          >
            <div style={{ display: "flex", fontSize: 10, letterSpacing: 2, color: "#64748b" }}>
              CERTIFICATE OF COMPLETION
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 18,
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: -0.8,
              }}
            >
              Amara Okafor
            </div>
            <div style={{ display: "flex", marginTop: 6, fontSize: 13, color: "#475569" }}>
              B.Sc. Computer Science
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 22,
              padding: "12px 14px",
              borderRadius: 10,
              border: "1px solid rgba(15,23,42,0.12)",
              backgroundColor: "rgba(255,255,255,0.7)",
              fontSize: 11,
              color: "#475569",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 8, letterSpacing: 1 }}>ISSUED</div>
              <div style={{ display: "flex", marginTop: 3, fontWeight: 700, color: "#0f172a" }}>
                18 May 2026
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 8, letterSpacing: 1 }}>GRADE</div>
              <div style={{ display: "flex", marginTop: 3, fontWeight: 700, color: "#0f172a" }}>
                A
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 8, letterSpacing: 1 }}>ID</div>
              <div style={{ display: "flex", marginTop: 3, fontWeight: 700, color: "#0f172a" }}>
                DP-…4182
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: "auto",
              paddingTop: 16,
              borderTop: "1px solid rgba(15,23,42,0.12)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 58,
                  height: 58,
                  borderRadius: 999,
                  border: "2px solid #10b981",
                  backgroundColor: "#ecfdf5",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 15,
                    top: 30,
                    width: 12,
                    height: 4,
                    borderRadius: 2,
                    display: "flex",
                    backgroundColor: "#047857",
                    transform: "rotate(45deg)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: 22,
                    top: 27,
                    width: 22,
                    height: 4,
                    borderRadius: 2,
                    display: "flex",
                    backgroundColor: "#047857",
                    transform: "rotate(-45deg)",
                  }}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontSize: 11, fontWeight: 700, color: "#047857" }}>
                  AUTHENTIC
                </div>
                <div style={{ display: "flex", fontSize: 9, color: "#64748b" }}>
                  Signature valid
                </div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <div style={{ display: "flex", fontSize: 9, letterSpacing: 1, color: "#0f766e" }}>
                ED25519
              </div>
              <div style={{ display: "flex", fontSize: 9, color: "#64748b" }}>
                sha256:8f3a…c91e
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
