const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ppe_platform';

mongoose.connect(MONGO_URI).then(() => console.log('MongoDB connected')).catch(err => console.error('MongoDB error:', err));

// Asset Schema
const assetSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  asset_code: { type: String, required: true, unique: true },
  description: String,
  asset_class: String,
  location: String,
  cost_center: String,
  acquisition_date: String,
  cost: Number,
  residual_value: { type: Number, default: 0 },
  useful_life_years: Number,
  depreciation_method: { type: String, default: 'SLM' },
  revaluation_flag: { type: Number, default: 0 },
  componentization: String,
  notes: String,
  status: { type: String, default: 'Active' },
  created_at: String,
  updated_at: String
}, { _id: false });

// Disposal Schema
const disposalSchema = new mongoose.Schema({
  id: String, asset_id: String, disposal_date: String,
  disposal_proceeds: Number, carrying_amount_at_disposal: Number,
  gain_loss: Number, disposal_reason: String, created_at: String
}, { _id: false });

// Revaluation Schema
const revaluationSchema = new mongoose.Schema({
  id: String, asset_id: String, revaluation_date: String,
  previous_carrying_amount: Number, new_carrying_amount: Number,
  surplus_deficit: Number, method: String, notes: String, created_at: String
}, { _id: false });

// Audit Log Schema
const auditSchema = new mongoose.Schema({
  id: String, entity_type: String, entity_id: String, action: String,
  field_changed: String, old_value: String, new_value: String,
  changed_by: String, changed_at: String
}, { _id: false });

module.exports = {
  Asset: mongoose.model('Asset', assetSchema),
  Disposal: mongoose.model('Disposal', disposalSchema),
  Revaluation: mongoose.model('Revaluation', revaluationSchema),
  AuditLog: mongoose.model('AuditLog', auditSchema)
};
