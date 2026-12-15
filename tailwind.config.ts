import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/features/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ocean: "#102F3A",
        tidal: {
          DEFAULT: "#176B70",
          deep: "#115559",
          hover: "#13595D",
        },
        mangrove: "#58A68C",
        mist: "#B7D5CB",
        cloud: "#F7F3EA",
        sand: "#ECE4D3",
        ivory: "#FFFDF8",
        ink: {
          DEFAULT: "#102F3A",
          secondary: "#244854",
          muted: "#3A5C66",
        },
        screening: {
          asset: "#A94343",
          habitat: "#2D806C",
          weak: "#C99A43",
          insufficient: "#858C95",
          nosignal: "#D8E1DF",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        display: ["var(--text-display)", { lineHeight: "1.08", letterSpacing: "-0.03em", fontWeight: "700" }],
        page: ["var(--text-page)", { lineHeight: "1.2", letterSpacing: "-0.02em", fontWeight: "700" }],
        panel: ["var(--text-panel)", { lineHeight: "1.3", letterSpacing: "-0.015em", fontWeight: "700" }],
        section: ["var(--text-section)", { lineHeight: "1.4", letterSpacing: "-0.01em", fontWeight: "600" }],
        body: ["var(--text-body)", { lineHeight: "1.55" }],
        support: ["var(--text-support)", { lineHeight: "1.45" }],
        metric: ["var(--text-metric)", { lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "500" }],
      },
      borderRadius: {
        xs: "var(--smr-radius-xs)",
        sm: "var(--smr-radius-sm)",
        md: "var(--smr-radius-md)",
        lg: "var(--smr-radius-lg)",
      },
      boxShadow: {
        "glass-sm": "var(--glass-shadow-sm)",
        "glass-md": "var(--glass-shadow-md)",
        "glass-lg": "var(--glass-shadow-lg)",
      },
    },
  },
  plugins: [],
};

export default config;
