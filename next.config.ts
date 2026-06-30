import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Cytoscape 仅在客户端使用，无需特殊 webpack 配置
};

export default nextConfig;
