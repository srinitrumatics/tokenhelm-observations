import type { Config } from "tailwindcss";

const config: Config = {
  // Class-based dark mode driven by settingsStore (theme: light/dark/system).
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0f172a",
        panel: "#111827",
      },
    },
  },
  plugins: [],
};

export default config;
