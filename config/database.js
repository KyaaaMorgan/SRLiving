const { Sequelize } = require('sequelize');

const sequelize = new Sequelize('srliving', 'root', '', {
  host: 'localhost',
  dialect: 'mysql'
});

module.exports = sequelize;
