const mongoose = require('mongoose');

const loginAttemptSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true
  },
  ip: {
    type: String,
    required: true
  },
  success: {
    type: Boolean,
    required: true
  },
  userAgent: String,
  timestamp: {
    type: Date,
    default: Date.now
  }
});

const LoginAttempt = mongoose.model('LoginAttempt', loginAttemptSchema);
module.exports = LoginAttempt;