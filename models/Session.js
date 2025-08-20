const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  type: { 
    type: String, 
    enum: ['conduite', 'code'], 
    required: true 
  },
  title: {
    type: String,
    required: true,
    default: function() {
      return this.type === 'conduite' 
        ? 'Séance de conduite' 
        : 'Cours de code';
    }
  },
  date: { 
    type: Date, 
    required: true 
  },
  duration: { 
    type: Number, 
    required: true,
    min: [30, 'La durée minimum est de 30 minutes']
  },
  maxParticipants: {
    type: Number,
    required: function() {
      return this.type === 'code';
    },
    validate: {
      validator: function(value) {
        // Allow undefined/null for driving sessions
        return this.type === 'conduite' ? !value : value >= 1;
      },
      message: props => 
        props.value ? 'Non applicable pour les séances de conduite' : 'Nombre de participants requis pour les séances de code'
    }
  },
  instructor: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  },
  student: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  },
  participants: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  }],
  status: { 
    type: String, 
    enum: ['planifié', 'confirmé', 'terminé', 'annulé'], 
    default: 'planifié' 
  }
}, { timestamps: true });

// Modify validation
sessionSchema.pre('validate', function(next) {
  if (this.type === 'code' && this.student) {
    this.invalidate('student', 'Non applicable pour les séances de code');
  }
  next();
});

const Session = mongoose.model('Session', sessionSchema);
module.exports = Session;