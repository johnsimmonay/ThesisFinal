const { User } = require('./models');

async function fixRoles() {
  try {
    console.log('Starting role fix...');
    
    // Fix spes role from 'schooladmin' to 'admin'
    const spes = await User.findOne({ where: { username: 'spes' } });
    if (spes) {
      spes.role = 'admin';
      await spes.save();
      console.log('Fixed spes role to admin');
    }

    // Fix sl2es role from 'schooladmin' to 'admin'
    const sl2es = await User.findOne({ where: { username: 'sl2es' } });
    if (sl2es) {
      sl2es.role = 'admin';
      await sl2es.save();
      console.log('Fixed sl2es role to admin');
    }

    console.log('Role fix completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error fixing roles:', error);
    process.exit(1);
  }
}

fixRoles(); 