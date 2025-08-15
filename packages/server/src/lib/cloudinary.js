const cloudinary = require('cloudinary').v2;

const cloudName = process.env.CLOUDINARY_CAMPAIGNS || process.env.CLOUDINARY_CLOUD_NAME_USER_ADMIN || '';
const apiKey = process.env.CLOUDINARY_CAMPAIGNS_API_KEY || process.env.CLOUDINARY_API_KEY_USER_ADMIN || '';
const apiSecret = process.env.CLOUDINARY_CAMPAIGNS_API_SECRET || process.env.CLOUDINARY_API_SECRET_USER_ADMIN || '';

if (!cloudName || !apiKey || !apiSecret) {
  console.warn('Cloudinary not fully configured. Set CLOUDINARY_CAMPAIGNS, CLOUDINARY_CAMPAIGNS_API_KEY, CLOUDINARY_CAMPAIGNS_API_SECRET');
}

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
  secure: true
});

module.exports = cloudinary;
