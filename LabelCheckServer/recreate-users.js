const bcrypt = require('bcrypt');
const { User, sequelize } = require('./models');

async function recreateUsers() {
  try {
    console.log('Starting user recreation...');
    
    // Clear existing users
    await User.destroy({ where: {} });
    console.log('Cleared existing users');
    
    // Create superadmin
    const superadminHash = await bcrypt.hash('superadmin123', 10);
    await User.create({
      username: 'superadmin',
      password: superadminHash,
      role: 'superadmin'
    });
    console.log('Created superadmin');
    
    // Create spes
    const spesHash = await bcrypt.hash('109810', 10);
    await User.create({
      username: 'spes',
      password: spesHash,
      role: 'admin',
      school: 'San Pedro Elementary School',
      location: 'Purok V, Barangay San Pedro, San Pablo City, Philippines'
    });
    console.log('Created spes');
    
    // Create sl2es
    const sl2esHash = await bcrypt.hash('109790', 10);
    await User.create({
      username: 'sl2es',
      password: sl2esHash,
      role: 'admin',
      school: 'San Lucas II Elementary School',
      location: 'Brgy. San Lucas II, San Pablo City, Philippines'
    });
    console.log('Created sl2es');
    
    console.log('User recreation completed successfully!');
    
    // Test the superadmin login
    const testUser = await User.findOne({ where: { username: 'superadmin' } });
    const testMatch = await testUser.comparePassword('superadmin123');
    console.log('Test login result:', testMatch);
    
    process.exit(0);
  } catch (error) {
    console.error('Error recreating users:', error);
    process.exit(1);
  }
}

recreateUsers(); 