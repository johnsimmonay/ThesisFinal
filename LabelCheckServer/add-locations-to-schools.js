const { User } = require('./models');
const { initializeDatabase } = require('./models');

async function addLocationsToSchools() {
  try {
    await initializeDatabase();

    console.log('Adding location coordinates to existing schools...');

    // Get all admin users (schools)
    const schools = await User.findAll({
      where: { role: 'admin' }
    });

    console.log(`Found ${schools.length} schools to update:`);

    // Add locations to existing schools
    const schoolLocations = [
      {
        school: 'San Pedro Elementary School',
        location: '14.5995,120.9842' // Manila, Philippines
      },
      {
        school: 'San Lucas II Elementary School', 
        location: '14.6091,121.0223' // Quezon City, Philippines
      }
    ];

    for (const schoolData of schoolLocations) {
      const school = schools.find(s => s.school === schoolData.school);
      if (school) {
        school.location = schoolData.location;
        await school.save();
        console.log(`✅ Updated ${schoolData.school} with location: ${schoolData.location}`);
      } else {
        console.log(`❌ School not found: ${schoolData.school}`);
      }
    }

    // Verify the updates
    console.log('\nVerifying updates...');
    const updatedSchools = await User.findAll({
      where: { role: 'admin' }
    });

    updatedSchools.forEach(school => {
      console.log(`  - ${school.school}: ${school.location || 'No location'}`);
    });

    console.log('\n🎉 Location updates completed successfully!');
    process.exit(0);

  } catch (error) {
    console.error('❌ Error updating school locations:', error.message);
    process.exit(1);
  }
}

addLocationsToSchools(); 