// utils/setup.js
const bcrypt = require('bcryptjs');
const User = require('../models/User');

module.exports = {
  createDefaultAdmin: async () => {
    const adminEmail = 'admin@autoecole.com';
    const adminExists = await User.findOne({ email: adminEmail });
    
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('adminpassword', 12);
      await User.create({
        name: 'Admin',
        email: adminEmail,
        password: hashedPassword,
        role: 'admin'
      });
      console.log('👑 Compte admin créé');
      return true;
    }
    return false;
  }
};