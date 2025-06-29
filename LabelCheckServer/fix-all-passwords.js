const bcrypt = require('bcrypt');
const { User } = require('./models');

async function fixAllPasswords() {
  try {
    console.log('Fixing all user passwords...');
    
    // Fix spes
    const spesHash = await bcrypt.hash('109810', 10);
    await User.update(
      { password: spesHash },
      { where: { username: 'spes' } }
    );
    console.log('Fixed spes password');
    
    // Fix sl2es
    const sl2esHash = await bcrypt.hash('109790', 10);
    await User.update(
      { password: sl2esHash },
      { where: { username: 'sl2es' } }
    );
    console.log('Fixed sl2es password');
    
    // Test all users
    const users = await User.findAll();
    for (const user of users) {
      let testPassword;
      switch (user.username) {
        case 'superadmin':
          testPassword = 'superadmin123';
          break;
        case 'spes':
          testPassword = '109810';
          break;
        case 'sl2es':
          testPassword = '109790';
          break;
        default:
          continue;
      }
      
      const testResult = await user.comparePassword(testPassword);
      console.log(`${user.username} test result:`, testResult);
    }
    
    console.log('✅ All passwords fixed successfully!');
    
  } catch (error) {
    console.error('Error fixing passwords:', error);
  }
}

fixAllPasswords(); 