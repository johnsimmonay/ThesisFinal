const bcrypt = require('bcrypt');
const { User } = require('./models');

async function debugPassword() {
  try {
    console.log('=== Password Debug ===');
    
    // Get the user
    const user = await User.findOne({ where: { username: 'superadmin' } });
    console.log('User found:', user ? 'Yes' : 'No');
    
    if (user) {
      console.log('User details:');
      console.log('- ID:', user.id);
      console.log('- Username:', user.username);
      console.log('- Role:', user.role);
      console.log('- Password length:', user.password.length);
      console.log('- Password starts with:', user.password.substring(0, 20));
      
      // Test the password we want to use
      const testPassword = 'superadmin123';
      console.log('\nTesting password:', testPassword);
      
      // Test direct bcrypt comparison
      const directResult = await bcrypt.compare(testPassword, user.password);
      console.log('Direct bcrypt result:', directResult);
      
      // Test the instance method
      const instanceResult = await user.comparePassword(testPassword);
      console.log('Instance method result:', instanceResult);
      
      // Create a new hash and compare
      const newHash = await bcrypt.hash(testPassword, 10);
      console.log('New hash starts with:', newHash.substring(0, 20));
      
      const newHashResult = await bcrypt.compare(testPassword, newHash);
      console.log('New hash comparison result:', newHashResult);
      
      // Check if the stored hash is valid
      const isValidHash = user.password.startsWith('$2b$');
      console.log('Stored password is valid bcrypt hash:', isValidHash);
    }
    
  } catch (error) {
    console.error('Error in debug:', error);
  }
}

debugPassword(); 