const express = require('express');
const router = express.Router();
const { authenticate, isAdmin } = require('../middleware/authMiddleware');
const User = require('../models/User');
const LoginAttempt = require('../models/LoginAttempt'); // Assurez-vous d'importer le modèle LoginAttempt

// Lister tous les utilisateurs (admin)
router.get('/', authenticate, isAdmin, async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Activer/désactiver un utilisateur (admin)
router.put('/:id/toggle-active', authenticate, isAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    
    user.isActive = !user.isActive;
    await user.save();
    
    res.json({ 
      message: `Utilisateur ${user.isActive ? 'activé' : 'désactivé'}`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isActive: user.isActive
      }
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Changer le rôle (admin)
router.put('/:id/change-role', authenticate, isAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin', 'student'].includes(role)) {
      return res.status(400).json({ error: 'Rôle invalide' });
    }
    
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    
    user.role = role;
    await user.save();
    
    res.json({ 
      message: `Rôle changé en ${role}`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Voir les tentatives de connexion (admin)
router.get('/login-attempts', authenticate, isAdmin, async (req, res) => {
  try {
    const attempts = await LoginAttempt.find()
      .sort({ timestamp: -1 })
      .limit(100);
    res.json(attempts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;