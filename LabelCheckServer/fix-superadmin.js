const bcrypt = require('bcrypt');
const { User } = require('./models');

async function fixSuperadmin() {
  try {
    console.log('Fixing superadmin password...');
    
    // Create the correct hash
    const correctHash = await bcrypt.hash('superadmin123', 10);
    console.log('Correct hash created:', correctHash.substring(0, 20) + '...');
    
    // Update the user directly in the database
    const result = await User.update(
      { password: correctHash },
      { where: { username: 'superadmin' } }
    );
    
    console.log('Update result:', result);
    
    // Test the fix
    const user = await User.findOne({ where: { username: 'superadmin' } });
    const testResult = await user.comparePassword('superadmin123');
    console.log('Test result after fix:', testResult);
    
    if (testResult) {
      console.log('✅ Superadmin password fixed successfully!');
    } else {
      console.log('❌ Fix failed');
    }
    
  } catch (error) {
    console.error('Error fixing superadmin:', error);
  }
}

fixSuperadmin(); 