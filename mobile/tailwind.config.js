/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        border: "hsl(214, 20%, 88%)",
        input: "hsl(214, 20%, 88%)",
        ring: "hsl(160, 84%, 31%)",
        background: "hsl(210, 20%, 98%)",
        foreground: "hsl(222, 47%, 11%)",
        primary: {
          DEFAULT: "hsl(160, 84%, 31%)",
          foreground: "hsl(0, 0%, 100%)",
        },
        secondary: {
          DEFAULT: "hsl(210, 20%, 94%)",
          foreground: "hsl(222, 47%, 11%)",
        },
        destructive: {
          DEFAULT: "hsl(0, 84%, 60%)",
          foreground: "hsl(0, 0%, 100%)",
        },
        muted: {
          DEFAULT: "hsl(210, 20%, 94%)",
          foreground: "hsl(215, 16%, 45%)",
        },
        accent: {
          DEFAULT: "hsl(160, 40%, 94%)",
          foreground: "hsl(160, 84%, 22%)",
        },
        card: {
          DEFAULT: "hsl(0, 0%, 100%)",
          foreground: "hsl(222, 47%, 11%)",
        },
      },
    },
  },
  plugins: [],
};
