const mongoose = require('mongoose');
const { ROLES } = require('../constants/enums');
const { OCCUPATIONS, isValidOccupation } = require('../constants/occupations');

const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ROLES, required: true },
    alias: { type: String, required: true, unique: true }, // e.g. "B-104": the only label A sees
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    age: { type: Number, min: 18, max: 120 },
    occupation: {
      category: { type: String, enum: Object.keys(OCCUPATIONS) },
      detail: { type: String, default: null },
    },
    consent: {
      given: { type: Boolean, default: false },
      date: { type: Date, default: null },
    },
    coachId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // learners only
  },
  { timestamps: true }
);

userSchema.pre('validate', function () {
  if (this.role === 'learner') {
    if (this.age == null) this.invalidate('age', 'Age is required for learners');
    if (!this.coachId) this.invalidate('coachId', 'Learners must be assigned a coach');
    const { category, detail } = this.occupation || {};
    if (!isValidOccupation(category, detail)) this.invalidate('occupation', 'Occupation must come from the fixed lists');
  } else if (this.coachId) {
    this.invalidate('coachId', 'Only learners have a coachId');
  }
});

// Never send passwordHash or email to the client by accident.
userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    role: this.role,
    alias: this.alias,
    age: this.age,
    occupation: this.occupation,
    consent: this.consent,
  };
};

module.exports = mongoose.model('User', userSchema);
