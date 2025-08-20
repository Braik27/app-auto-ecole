require('dotenv').config();

module.exports = {
  DB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/auto-ecole',
  JWT_SECRET: process.env.JWT_SECRET || 'votre_secret_super_securise'
};