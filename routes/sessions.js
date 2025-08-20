const express = require('express');
const router = express.Router();
const Session = require('../models/Session');
const { authenticate, isAdmin, isStudent } = require('../middleware/authMiddleware');

// Créer une session (admin seulement)
router.post('/', authenticate, isAdmin, async (req, res) => {
  try {
    const session = new Session(req.body);
    await session.save();
    res.status(201).json(session);
  } catch (err) {
    console.error('Erreur lors de la création de la session:', err);
    res.status(400).json({ error: err.message });
  }
});

// Lister toutes les sessions (admin)
router.get('/', authenticate, async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'student') {
      filter.$or = [
        { 'student': req.user._id },
        { 'participants': req.user._id }
      ];
    }
    
    const sessions = await Session.find(filter)
      .populate('student', 'name email')
      .populate('participants', 'name email');
      
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Réserver une séance de conduite (élève)
router.post('/:id/book-conduite', authenticate, isStudent, async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    
    if (!session || session.type !== 'conduite') {
      return res.status(404).json({ error: 'Séance de conduite non trouvée' });
    }
    
    if (session.student) {
      return res.status(400).json({ error: 'Séance déjà réservée' });
    }
    
    session.student = req.user._id;
    session.status = 'confirmé';
    await session.save();
    
    res.json({ message: 'Réservation confirmée', session });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Rejoindre une séance de code (élève)
router.post('/:id/join-code', authenticate, isStudent, async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    
    if (!session || session.type !== 'code') {
      return res.status(404).json({ error: 'Séance de code non trouvée' });
    }
    
    if (session.participants.includes(req.user._id)) {
      return res.status(400).json({ error: 'Vous êtes déjà inscrit' });
    }
    
    if (session.participants.length >= session.maxParticipants) {
      return res.status(400).json({ error: 'Séance complète' });
    }
    
    session.participants.push(req.user._id);
    await session.save();
    
    res.json({ message: 'Inscription confirmée', session });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Annuler une réservation (élève)
router.post('/:id/cancel', authenticate, isStudent, async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    
    if (!session) {
      return res.status(404).json({ error: 'Séance non trouvée' });
    }
    
    if (session.type === 'conduite' && session.student.equals(req.user._id)) {
      session.student = null;
      session.status = 'planifié';
    } else if (session.type === 'code') {
      session.participants = session.participants.filter(
        id => !id.equals(req.user._id)
      );
    } else {
      return res.status(403).json({ error: 'Action non autorisée' });
    }
    
    await session.save();
    res.json({ message: 'Réservation annulée', session });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;