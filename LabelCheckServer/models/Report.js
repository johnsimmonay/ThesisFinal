const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Report = sequelize.define('Report', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  reporterName: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'Optional name of the person reporting'
  },
  schoolName: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'Name of the school where the violation was found'
  },
  phoneNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'Philippine phone number for contact'
  },
  productName: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'Name of the non-compliant product'
  },
  imageUrl: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: 'URL or path to the scanned image'
  },
  scanResult: {
    type: DataTypes.JSON,
    allowNull: false,
    comment: 'Complete scan result data'
  },
  status: {
    type: DataTypes.ENUM('pending', 'reviewed', 'resolved', 'dismissed'),
    defaultValue: 'pending'
  },
  adminNotes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Notes from superadmin about the report'
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'IP address for spam prevention'
  },
  userAgent: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'User agent for spam prevention'
  },
  reportDate: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    comment: 'When the report was submitted'
  }
}, {
  tableName: 'reports',
  timestamps: true,
  indexes: [
    {
      fields: ['status']
    },
    {
      fields: ['schoolName']
    },
    {
      fields: ['reportDate']
    }
  ]
});

module.exports = Report; 