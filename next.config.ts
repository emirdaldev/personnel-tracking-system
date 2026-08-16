/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      {
        source: '/yönetici', // Eğer biri Türkçe yazarsa
        destination: '/yonetici', // Onu otomatik buraya fırlat
        permanent: true,
      },
    ];
  },
};

export default nextConfig;