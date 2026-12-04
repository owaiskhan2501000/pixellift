import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#070b14",
        panel: "#0f172a",
      },
    },
  },
  plugins: [],
};
export default config;
