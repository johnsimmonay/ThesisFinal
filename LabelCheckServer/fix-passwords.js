const bcrypt = require('bcrypt');
const { User } = require('./models');

async function fixPasswords() {
  try {
    console.log('Starting password fix...');
    
    // Fix superadmin password
    const superadmin = await User.findOne({ where: { username: 'superadmin' } });
    if (superadmin) {
      superadmin.password = await bcrypt.hash('superadmin123', 10);
      await superadmin.save();
      console.log('Fixed superadmin password');
    }

    // Fix spes password
    const spes = await User.findOne({ where: { username: 'spes' } });
    if (spes) {
      spes.password = await bcrypt.hash('109810', 10);
      await spes.save();
      console.log('Fixed spes password');
    }

    // Fix sl2es password
    const sl2es = await User.findOne({ where: { username: 'sl2es' } });
    if (sl2es) {
      sl2es.password = await bcrypt.hash('109790', 10);
      await sl2es.save();
      console.log('Fixed sl2es password');
    }

    console.log('Password fix completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error fixing passwords:', error);
    process.exit(1);
  }
}

fixPasswords(); 