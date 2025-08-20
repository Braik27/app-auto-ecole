require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const User = require('./models/User'); 
const { authenticate, isAdmin } = require('./middleware/authMiddleware'); // Ajout de cette ligne

// Initialisation Express
const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Connexion MongoDB
console.log('MONGODB_URI:', process.env.MONGODB_URI);
mongoose.connect(process.env.MONGODB_URI)
.then(() => console.log('✅ Connecté à MongoDB'))
.catch(err => console.error('❌ Erreur MongoDB:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/sessions', require('./routes/sessions'));
// Créer un utilisateur (admin seulement)
app.post('/api/users', authenticate, isAdmin, async (req, res) => {
  try {
    const User = mongoose.model('User');
    const { name, email, password, role } = req.body;
    // Validation des données
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Tous les champs sont obligatoires' });
    }
    // Vérifier si l'email existe déjà
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ error: 'Email déjà utilisé' });
    }
    // Créer l'utilisateur
    const user = await User.create({ name, email, password, role: role || 'student' });
    // Réponse sans le mot de passe
    res.status(201).json({
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Gestion des erreurs
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Erreur serveur' });
});

// Route 404
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint non trouvé' });
});

// Démarrer le serveur
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => 
  console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`));