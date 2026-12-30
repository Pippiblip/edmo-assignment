import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      page: "var(--color-bg-page)",
      surface: "var(--color-bg-surface)",
      hover: "var(--color-bg-hover)",
      selected: "var(--color-bg-selected)",
      line: "var(--color-border-subtle)",
      control: "var(--color-border-control)",
      ink: {
        DEFAULT: "var(--color-text-primary)",
        secondary: "var(--color-text-secondary)",
        muted: "var(--color-text-muted)",
      },
      "on-accent": "var(--color-text-on-accent)",
      accent: {
        DEFAULT: "var(--color-accent)",
        hover: "var(--color-accent-hover)",
      },
      success: {
        DEFAULT: "var(--color-success)",
        bg: "var(--color-success-bg)",
      },
      danger: {
        DEFAULT: "var(--color-danger)",
        bg: "var(--color-danger-bg)",
      },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
