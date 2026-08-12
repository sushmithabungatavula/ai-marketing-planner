import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/ai-marketing-planner/" : "/",
  plugins: [react()],
}));
