const { User, ScanHistory } = require('./models');
const { initializeDatabase } = require('./models');

async function testDatabase() {
  try {
    console.log('Testing database connection...');
    await initializeDatabase();
    console.log('✅ Database connection successful!');

    // Test if we can query users
    console.log('\nTesting user queries...');
    const users = await User.findAll();
    console.log(`✅ Found ${users.length} users in database`);

    // Show admin users (schools)
    const adminUsers = users.filter(user => user.role === 'admin');
    console.log(`✅ Found ${adminUsers.length} admin users (schools):`);
    adminUsers.forEach(user => {
      console.log(`  - ${user.school} (${user.username})`);
    });

    // Test if we can query scan history
    console.log('\nTesting scan history queries...');
    const scanHistory = await ScanHistory.findAll({
      order: [['timestamp', 'DESC']],
      limit: 5
    });
    console.log(`✅ Found ${scanHistory.length} scan history entries`);

    if (scanHistory.length > 0) {
      console.log('Recent scans:');
      scanHistory.forEach(scan => {
        console.log(`  - ${scan.school || 'Unknown'} - ${scan.timestamp} - ${scan.scanResult?.category || 'Unknown'}`);
      });
    }

    // Test school-specific history
    if (adminUsers.length > 0) {
      const firstSchool = adminUsers[0].school;
      console.log(`\nTesting history for ${firstSchool}...`);
      const schoolHistory = await ScanHistory.findAll({
        where: { school: firstSchool },
        order: [['timestamp', 'DESC']]
      });
      console.log(`✅ Found ${schoolHistory.length} scans for ${firstSchool}`);
    }

    console.log('\n🎉 Database test completed successfully!');
    process.exit(0);

  } catch (error) {
    console.error('❌ Database test failed:', error.message);
    
    if (error.name === 'SequelizeConnectionRefusedError') {
      console.log('\n💡 To fix this:');
      console.log('1. Install PostgreSQL');
      console.log('2. Create a database named "labelcheck"');
      console.log('3. Create a user "lc_user" with password "lc_pass"');
      console.log('4. Or update config/database.js with your database settings');
    }
    
    process.exit(1);
  }
}

testDatabase(); 