import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const backendUrl =
    env.VITE_DEV_BACKEND_URL || "http://127.0.0.1:5071";

  const verifyBackendCertificate = backendUrl.startsWith("https://");

  return {
    plugins: [react()],

    server: {
      host: true,
      port: 5173,

      allowedHosts: [
        "localhost",
        "127.0.0.1",
      ],

      proxy: {
        "/react/api": {
          target: backendUrl,
          changeOrigin: true,
          secure: verifyBackendCertificate,
        },

        "/static": {
          target: backendUrl,
          changeOrigin: true,
          secure: verifyBackendCertificate,
        },
      },
    },
  };
});
