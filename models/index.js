const sequelize = require('../config/database');
const User = require('./User');
const ScanHistory = require('./ScanHistory');
const Report = require('./Report');

// Initialize database and sync models
const initializeDatabase = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established successfully.');
    
    // Sync models. Avoid destructive/implicit schema changes in production.
    // In production, rely on migrations or a one-time manual sync without `alter`/`force`.
    if (process.env.NODE_ENV === 'production') {
      await sequelize.sync();
    } else {
      await sequelize.sync({ alter: true });
    }
    console.log('Database models synchronized.');
    
    // Create default users only in development by default.
    // In production, enable explicitly via SEED_DEFAULT_USERS=true.
    const shouldSeedDefaults = process.env.NODE_ENV !== 'production' || process.env.SEED_DEFAULT_USERS === 'true';
    if (shouldSeedDefaults) {
      await createDefaultUsers();
    }
    
    console.log('Database initialization completed successfully.');
  } catch (error) {
    console.error('Unable to connect to the database:', error);
    throw error;
  }
};

const createDefaultUsers = async () => {
  try {
    // Check if superadmin exists
    const superadminExists = await User.findOne({ where: { username: 'superadmin' } });
    if (!superadminExists) {
      await User.create({
        username: 'superadmin',
        password: 'superadmin123',
        role: 'superadmin'
      });
      console.log('Superadmin user created.');
    }

    // Check if spes admin exists
    const spesExists = await User.findOne({ where: { username: 'spes' } });
    if (!spesExists) {
      await User.create({
        username: 'spes',
        password: '109810',
        role: 'admin',
        school: 'San Pedro Elementary School',
        location: 'Purok V, Barangay San Pedro, San Pablo City, Philippines'
      });
      console.log('SPES admin user created.');
    }

    // Check if sl2es admin exists
    const sl2esExists = await User.findOne({ where: { username: 'sl2es' } });
    if (!sl2esExists) {
      await User.create({
        username: 'sl2es',
        password: '109790',
        role: 'admin',
        school: 'San Lucas II Elementary School',
        location: 'Brgy. San Lucas II, San Pablo City, Philippines'
      });
      console.log('SL2ES admin user created.');
    }
  } catch (error) {
    console.error('Error creating default users:', error);
    throw error;
  }
};

module.exports = {
  sequelize,
  User,
  ScanHistory,
  Report,
  initializeDatabase
}; 