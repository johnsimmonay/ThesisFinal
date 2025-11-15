const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ScanHistory = sequelize.define('ScanHistory', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  school: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  productCategory: {
    type: DataTypes.ENUM('Biscuit', 'Snack', 'Beverage'),
    allowNull: true,
  },
  foodName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  productCategory: {
    type: DataTypes.ENUM('Biscuit', 'Snack', 'Beverage'),
    allowNull: true,
  },
  timestamp: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  scanResult: {
    type: DataTypes.JSON,
    allowNull: false,
  },
  imageUri: {
    type: DataTypes.STRING,
    allowNull: true,
  }
});

module.exports = ScanHistory; 