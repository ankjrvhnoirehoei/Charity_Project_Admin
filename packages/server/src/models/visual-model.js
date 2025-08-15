const mongoose = require('mongoose');
const { Schema } = mongoose;

const Visual = new Schema({
  visualID: {
    type: String,
    required: true,
    unique: true,
  },
  link: {            // original link / fallback or Cloudinary secure_url
    type: String,
    required: true,
  },
  secureUrl: {       // cloudinary secure_url (optional, preferred)
    type: String,
    default: ''
  },
  cloudinaryPublicId: { // Cloudinary public_id to delete later
    type: String,
    default: ''
  },
  mediaType: {
    type: String,
    enum: ['image', 'video'],
    required: true
  },
  usedBy: {
    type: Schema.Types.ObjectId,
    refPath: 'usage'
  },
  usage: {
    type: String,
    enum: ['user', 'admin', 'campaign'],
    required: true
  },
}, {
  versionKey: false
});

module.exports = mongoose.model('Visual', Visual);
