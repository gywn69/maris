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
        cloud: "#F4F7F6",
        sand: "#E5EFEC",
        ivory: "#FFFFFF",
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
        display: ["var(--text-display)", { lineHeight: "1.05", letterSpacing: "-0.035em", fontWeight: "800" }],
        page: ["var(--text-page)", { lineHeight: "1.12", letterSpacing: "-0.028em", fontWeight: "800" }],
        panel: ["var(--text-panel)", { lineHeight: "1.26", letterSpacing: "-0.018em", fontWeight: "700" }],
        section: ["var(--text-section)", { lineHeight: "1.38", letterSpacing: "-0.01em", fontWeight: "600" }],
        lead: ["var(--text-lead)", { lineHeight: "1.62", letterSpacing: "-0.005em", fontWeight: "400" }],
        body: ["var(--text-body)", { lineHeight: "1.6" }],
        ui: ["var(--text-ui)", { lineHeight: "1.45" }],
        support: ["var(--text-support)", { lineHeight: "1.48" }],
        caption: ["var(--text-caption)", { lineHeight: "1.4" }],
        metric: ["var(--text-metric)", { lineHeight: "1.08", letterSpacing: "-0.028em", fontWeight: "800" }],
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
