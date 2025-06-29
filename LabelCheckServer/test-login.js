const bcrypt = require('bcrypt');
const { User } = require('./models');

async function testLogin() {
  try {
    console.log('Testing login process...');
    
    // Find superadmin user
    const user = await User.findOne({ where: { username: 'superadmin' } });
    if (!user) {
      console.log('User not found');
      return;
    }
    
    console.log('User found:', {
      id: user.id,
      username: user.username,
      role: user.role,
      passwordLength: user.password.length,
      passwordStartsWith: user.password.substring(0, 10)
    });
    
    // Test password comparison
    const testPassword = 'superadmin123';
    const isMatch = await user.comparePassword(testPassword);
    console.log('Password match:', isMatch);
    
    // Also test direct bcrypt comparison
    const directMatch = await bcrypt.compare(testPassword, user.password);
    console.log('Direct bcrypt match:', directMatch);
    
    console.log('Test completed');
  } catch (error) {
    console.error('Error testing login:', error);
  }
}

testLogin(); 