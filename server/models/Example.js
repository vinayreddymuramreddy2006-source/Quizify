const mongoose = require('mongoose');

const exampleSchema = new mongoose.Schema({}, { timestamps: true });

module.exports = mongoose.model('Example', exampleSchema);
