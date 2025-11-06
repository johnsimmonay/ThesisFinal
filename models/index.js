const sequelize = require('../config/database');
const User = require('./User');
const ScanHistory = require('./ScanHistory');
const Report = require('./Report');

// Initialize database and sync models
const initializeDatabase = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established successfully.');
    
    // Sync models safely:
    // - In production: Only create tables if they don't exist (no alterations, no drops)
    // - In development: Allow alterations for easier development
    // - force: false (default) ensures tables are NEVER dropped
    // - alter: only true in dev or when explicitly enabled via SEQUELIZE_ALTER=true
    const isProduction = process.env.NODE_ENV === 'production';
    const shouldAlter = process.env.SEQUELIZE_ALTER === 'true' || !isProduction;
    
    await sequelize.sync({ 
      alter: shouldAlter,
      force: false  // Explicitly prevent dropping tables
    });
    
    if (isProduction) {
      console.log('Database models synchronized (production mode: no schema alterations).');
    } else {
      console.log('Database models synchronized (development mode: alterations enabled).');
    }
    
    // Always create default users if they don't exist (checks are done inside createDefaultUsers)
    // This ensures fresh databases are populated with default users regardless of environment
    await createDefaultUsers();
    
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