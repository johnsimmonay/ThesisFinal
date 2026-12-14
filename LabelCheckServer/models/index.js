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
    if (process.env.DEMO_MODE === 'true') {
      await createDemoData();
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

// ─── Public demo data ────────────────────────────────────────────────
// Fictional schools around San Pablo City (the map's default region), so the hosted
// demo never shows real schools with made-up results. Idempotent: anything a demo
// visitor deletes is restored on the next start.
const DEMO_SCHOOLS = [
  {
    username: 'demo_admin',
    school: 'Demo Elementary School A',
    location: '14.0720, 121.3190',
    scans: [
      { foodName: 'Plain crackers (demo)', productCategory: 'Food', values: { totalCarb: 8, sodium: 110, satFat: 1, transFat: 0 } },
      { foodName: 'Oatmeal cookies (demo)', productCategory: 'Food', values: { totalCarb: 15, sodium: 150, satFat: 2, transFat: 0 } },
    ],
  },
  {
    username: 'demo_school_b',
    school: 'Demo Elementary School B',
    location: '14.0600, 121.3350',
    scans: [
      { foodName: 'Chocolate wafer (demo)', productCategory: 'Food', values: { totalCarb: 28, sodium: 95, satFat: 6, transFat: 0.5 } },
    ],
  },
  {
    username: 'demo_school_c',
    school: 'Demo Elementary School C',
    location: '14.0810, 121.3420',
    scans: [
      { foodName: 'Unsweetened soy milk (demo)', productCategory: 'Beverage', values: { totalCarb: 4, sodium: 90, satFat: 0.5, transFat: 0 } },
    ],
  },
  {
    username: 'demo_school_d',
    school: 'Demo Elementary School D',
    location: '14.0530, 121.3150',
    scans: [],
  },
];

const createDemoData = async () => {
  const { classifyOverall } = require('../classify');
  const crypto = require('crypto');
  const demoPassword = process.env.DEMO_PASSWORD || 'labelcheck-demo';

  const superadmin = await User.findOne({ where: { username: 'demo_superadmin' } });
  if (!superadmin) {
    await User.create({ username: 'demo_superadmin', password: demoPassword, role: 'superadmin' });
  }

  for (const demo of DEMO_SCHOOLS) {
    let admin = await User.findOne({ where: { username: demo.username } });
    if (!admin) {
      admin = await User.create({
        username: demo.username,
        // Only demo_admin is a login shown to visitors; the other schools get a random password.
        password: demo.username === 'demo_admin' ? demoPassword : crypto.randomBytes(16).toString('hex'),
        role: 'admin',
        school: demo.school,
        location: demo.location,
      });
    }
    const existingScans = await ScanHistory.count({ where: { school: demo.school } });
    if (existingScans === 0) {
      for (const [i, scan] of demo.scans.entries()) {
        const { individual, overall } = classifyOverall(scan.values);
        await ScanHistory.create({
          userId: admin.id,
          school: demo.school,
          foodName: scan.foodName,
          productCategory: scan.productCategory,
          timestamp: new Date(Date.now() - (i + 1) * 26 * 60 * 60 * 1000),
          scanResult: { ...scan.values, category: overall, detail: individual },
        });
      }
    }
  }
  console.log('Demo data ready.');
};

module.exports = {
  sequelize,
  User,
  ScanHistory,
  Report,
  initializeDatabase
}; 