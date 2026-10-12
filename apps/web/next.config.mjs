/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@verificador/core', '@verificador/banks', '@verificador/db'],
};

export default nextConfig;
