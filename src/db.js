const mongoose = require('mongoose');
const config = require('./config');

async function connect() {
  await mongoose.connect(config.mongoUri);
  return mongoose.connection;
}

module.exports = { connect, mongoose };
