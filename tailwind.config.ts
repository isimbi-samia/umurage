import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// Every colour is a variable in src/index.css, so the light and dark looks change in one place.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
// Status colours: 200-400 for words, 500-700 for dots and buttons, 800-950 for soft backgrounds and borders.
const tone = (n: string) => ({ 100: v(`${n}-ink`), 200: v(`${n}-ink`), 300: v(`${n}-ink`), 400: v(`${n}-ink`), 500: v(n), 600: v(n), 700: v(n), 800: v(n), 900: v(n), 950: v(n) });

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "2rem", screens: { "2xl": "1400px" } },
    extend: {
      colors: {
        umurage: {
          bg: v("bg"), surface: v("surface"), card: v("card"), raised: v("raised"), border: v("line"), gold: v("gold"), strong: v("strong"), ongold: v("on-gold"),
          "gold-dim": v("strong"), cream: v("ink"), muted: v("muted-ink"), subtle: v("subtle"), verified: v("green-ink"),
        },
        amber: { 50: v("ink"), 100: v("ink"), 200: v("gold"), 300: v("gold"), 400: v("gold"), 500: v("strong"), 600: v("strong"), 700: v("strong"), 800: v("strong"), 900: v("strong"), 950: v("strong") },
        yellow: tone("amberish"), orange: tone("amberish"),
        red: tone("red"), rose: tone("red"), green: tone("green"), emerald: tone("green"), blue: tone("blue"), sky: tone("blue"), cyan: tone("blue"), indigo: tone("purple"), purple: tone("purple"),
        border: "hsl(var(--border))", input: "hsl(var(--input))", ring: "hsl(var(--ring))", background: "hsl(var(--background))", foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        card: { DEFAULT: "hsl(var(--card-hsl))", foreground: "hsl(var(--foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
      },
      fontFamily: { cinzel: ["'Cinzel Variable'", "Cinzel", "Georgia", "serif"], inter: ["'Inter Variable'", "Inter", "system-ui", "sans-serif"] },
      // A little larger than Tailwind's usual sizes: most of the app is set in xs and sm.
      fontSize: { "2xs": ["0.72rem", "1rem"], xs: ["0.8125rem", "1.2rem"], sm: ["0.9rem", "1.35rem"] },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
      boxShadow: { lift: "var(--lift)" },
      transitionTimingFunction: { smooth: "cubic-bezier(0.4, 0, 0.2, 1)" },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: { "accordion-down": "accordion-down 0.2s ease-out", "accordion-up": "accordion-up 0.2s ease-out" },
    },
  },
  plugins: [animate],
} satisfies Config;
