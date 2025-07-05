const { User, ScanHistory } = require('./models');
const { initializeDatabase } = require('./models');

async function testSchoolHistory() {
  try {
    console.log('Testing school history functionality...');
    await initializeDatabase();

    // Get all admin users (schools)
    const schools = await User.findAll({
      where: { role: 'admin' }
    });

    console.log(`\nFound ${schools.length} schools:`);
    schools.forEach(school => {
      console.log(`  - ${school.school}`);
    });

    // Test history for each school
    for (const school of schools) {
      console.log(`\n📊 Testing history for ${school.school}:`);
      
      const history = await ScanHistory.findAll({
        where: { school: school.school },
        order: [['timestamp', 'DESC']]
      });

      console.log(`  Found ${history.length} scans`);

      if (history.length > 0) {
        console.log('  Recent scans:');
        history.slice(0, 3).forEach(scan => {
          const category = scan.scanResult?.category || 'Unknown';
          const foodName = scan.foodName || 'Unnamed';
          const date = new Date(scan.timestamp).toLocaleDateString();
          console.log(`    - ${foodName} (${category}) - ${date}`);
        });

        // Calculate compliance stats
        const stats = {
          green: 0,
          yellow: 0,
          red: 0,
          noData: 0
        };

        history.forEach(scan => {
          const category = scan.scanResult?.category;
          if (category === 'GREEN') stats.green++;
          else if (category === 'YELLOW') stats.yellow++;
          else if (category === 'RED') stats.red++;
          else stats.noData++;
        });

        console.log('  Compliance stats:');
        console.log(`    ✅ Green: ${stats.green}`);
        console.log(`    ⚠️ Yellow: ${stats.yellow}`);
        console.log(`    ❌ Red: ${stats.red}`);
        console.log(`    ❓ No Data: ${stats.noData}`);
      }
    }

    console.log('\n🎉 School history test completed successfully!');
    process.exit(0);

  } catch (error) {
    console.error('❌ School history test failed:', error.message);
    process.exit(1);
  }
}

testSchoolHistory(); 