const { User, ScanHistory } = require('./models');
const { initializeDatabase } = require('./models');

async function testMapAPI() {
  try {
    await initializeDatabase();

    console.log('Testing map API functionality...');

    // Get all schools (admin users)
    const schools = await User.findAll({
      where: { role: 'admin' },
      attributes: ['school', 'location'],
    });

    console.log(`\nFound ${schools.length} schools:`);
    schools.forEach(school => {
      console.log(`  - ${school.school}: ${school.location || 'No location'}`);
    });

    // Get compliance data for each school
    const schoolsWithCompliance = await Promise.all(
      schools.map(async (school) => {
        // Get the latest scan for this school
        const latestScan = await ScanHistory.findOne({
          where: { school: school.school },
          order: [['timestamp', 'DESC']],
        });

        let compliance = 'NoData';
        let lastScanDate = null;

        if (latestScan) {
          lastScanDate = latestScan.timestamp;
          
          // Determine compliance based on the latest scan
          const scanResult = latestScan.scanResult;
          if (scanResult && scanResult.category) {
            compliance = scanResult.category; // GREEN, YELLOW, or RED
          }
        }

        // Parse location string to get coordinates
        let coordinates = null;
        if (school.location) {
          try {
            const [lat, lng] = school.location.split(',').map(coord => parseFloat(coord.trim()));
            if (!isNaN(lat) && !isNaN(lng)) {
              coordinates = { latitude: lat, longitude: lng };
            }
          } catch (error) {
            console.error(`Error parsing location for school ${school.school}:`, error);
          }
        }

        return {
          school: school.school,
          coordinates,
          compliance,
          lastScanDate,
        };
      })
    );

    console.log('\nMap API response:');
    schoolsWithCompliance.forEach(school => {
      console.log(`  - ${school.school}:`);
      console.log(`    Coordinates: ${school.coordinates ? `${school.coordinates.latitude}, ${school.coordinates.longitude}` : 'None'}`);
      console.log(`    Compliance: ${school.compliance}`);
      console.log(`    Last Scan: ${school.lastScanDate ? new Date(school.lastScanDate).toLocaleDateString() : 'None'}`);
    });

    // Check which schools will show on map
    const schoolsWithCoordinates = schoolsWithCompliance.filter(school => school.coordinates);
    console.log(`\n🎯 Schools that will appear on map: ${schoolsWithCoordinates.length}`);
    schoolsWithCoordinates.forEach(school => {
      console.log(`  - ${school.school} (${school.compliance})`);
    });

    console.log('\n🎉 Map API test completed successfully!');
    process.exit(0);

  } catch (error) {
    console.error('❌ Map API test failed:', error.message);
    process.exit(1);
  }
}

testMapAPI(); 