// routes/auth.js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const transporter = require('../config/email');
const User = require('../models/User');
const LoginAttempt = require('../models/LoginAttempt');

// Expression régulière pour valider les emails
const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;

// Configuration du rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limite à 5 tentatives
  message: { 
    error: 'Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes.' 
  },
  skipSuccessfulRequests: true,
  standardHeaders: true, // Retourne les headers Rate-Limit-*
  legacyHeaders: false, // Désactive les headers X-RateLimit-*
});

// Fonction de journalisation
const logLoginAttempt = async (email, success, req) => {
  try {
    await LoginAttempt.create({
      email,
      success,
      ip: req.ip,
      userAgent: req.headers['user-agent']
    });

    // Log console pour debug
    console.log(`[${new Date().toISOString()}] Login ${success ? 'SUCCESS' : 'FAILURE'} for ${email} from IP: ${req.ip}`);
  } catch (err) {
    console.error('Erreur de journalisation:', err);
  }
};

// Route d'enregistrement
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    
    // Validation des entrées de base
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Tous les champs sont obligatoires' });
    }
    
    // Validation du nom
    if (name.length < 2 || name.length > 30) {
      return res.status(400).json({ 
        error: 'Le nom doit contenir entre 2 et 30 caractères' 
      });
    }
    
    // Validation de l'email
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Format email invalide' });
    }
    
    // Validation de la complexité du mot de passe
    if (!/(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{6,}/.test(password)) {
      return res.status(400).json({ 
        error: 'Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre' 
      });
    }

    // Validation du rôle
    const validRoles = ['student', 'instructor', 'admin'];
    if (role && !validRoles.includes(role)) {
      return res.status(400).json({ 
        error: 'Rôle invalide' 
      });
    }

    // Vérification si l'utilisateur existe déjà
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ error: 'Email déjà utilisé' });
    }

    // Création de l'utilisateur
    const user = new User({
      name,
      email,
      password,
      role: role || 'student'
    });

    await user.save();
    
    // Génération du token JWT
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Erreur register:', err);
    res.status(400).json({ error: err.message });
  }
});

// Route de connexion avec journalisation
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Validation des entrées
    if (!email || !password) {
      await logLoginAttempt(email, false, req);
      return res.status(400).json({ error: 'Email et mot de passe requis' });
    }
    
    if (!emailRegex.test(email)) {
      await logLoginAttempt(email, false, req);
      return res.status(400).json({ error: 'Format email invalide' });
    }

    // Vérifier l'existence de l'utilisateur
    const user = await User.findOne({ email }).select('+password');
    
    if (!user) {
      await logLoginAttempt(email, false, req);
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    // Vérifier si le compte est actif
    if (user.isActive === false) {
      await logLoginAttempt(email, false, req);
      return res.status(403).json({ error: 'Compte désactivé' });
    }

    // Comparer les mots de passe
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await logLoginAttempt(email, false, req);
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    // Succès de connexion
    await logLoginAttempt(email, true, req);

    // Générer le token JWT
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Erreur login:', err);
    await logLoginAttempt(req.body.email || 'unknown', false, req);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Mot de passe oublié - demande de réinitialisation
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !emailRegex.test(email)) {
      return res.status(400).json({ error: 'Email invalide' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: 'Aucun compte associé à cet email' });
    }

    // Générer un token
    const resetToken = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 heure
    await user.save();

    // Envoyer l'email
    const resetUrl = `http://localhost:5000/api/auth/reset-password/${resetToken}`;
    
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: 'Réinitialisation de mot de passe',
      html: `
        <h1>Réinitialisation de votre mot de passe</h1>
        <p>Pour réinitialiser votre mot de passe, cliquez sur le lien suivant :</p>
        <a href="${resetUrl}">${resetUrl}</a>
        <p>Ce lien expirera dans 1 heure.</p>
        <p>Si vous n'avez pas demandé de réinitialisation, ignorez cet email.</p>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ message: 'Email de réinitialisation envoyé' });

  } catch (err) {
    console.error('Erreur forgot-password:', err);
    res.status(500).json({ error: 'Erreur lors de l\'envoi de l\'email' });
  }
});

// Réinitialisation du mot de passe
router.post('/reset-password/:token', async (req, res) => {
  try {
    const { password } = req.body;
    const { token } = req.params;

    // Validation du nouveau mot de passe
    if (!/(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{6,}/.test(password)) {
      return res.status(400).json({ 
        error: 'Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre' 
      });
    }

    // Trouver l'utilisateur avec le token valide
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ 
        error: 'Token invalide ou expiré' 
      });
    }

    // Mettre à jour le mot de passe
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Envoyer email de confirmation
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: 'Votre mot de passe a été modifié',
      html: `
        <h1>Modification du mot de passe réussie</h1>
        <p>Votre mot de passe a été modifié avec succès.</p>
        <p>Si vous n'êtes pas à l'origine de ce changement, contactez-nous immédiatement.</p>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ message: 'Mot de passe réinitialisé avec succès' });

  } catch (err) {
    console.error('Erreur reset-password:', err);
    res.status(500).json({ error: 'Erreur lors de la réinitialisation' });
  }
});

module.exports = router;