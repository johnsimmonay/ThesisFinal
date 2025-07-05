const { User, ScanHistory } = require('./models');
const { initializeDatabase } = require('./models');

async function addSampleSchools() {
  try {
    await initializeDatabase();

    // Sample schools with locations (latitude, longitude)
    const sampleSchools = [
      {
        username: 'admin_school1',
        password: 'password123',
        role: 'admin',
        school: 'Lincoln High School',
        location: '40.7128,-74.0060', // New York City
        isActive: true
      },
      {
        username: 'admin_school2',
        password: 'password123',
        role: 'admin',
        school: 'Washington Elementary',
        location: '34.0522,-118.2437', // Los Angeles
        isActive: true
      },
      {
        username: 'admin_school3',
        password: 'password123',
        role: 'admin',
        school: 'Franklin Middle School',
        location: '41.8781,-87.6298', // Chicago
        isActive: true
      },
      {
        username: 'admin_school4',
        password: 'password123',
        role: 'admin',
        school: 'Jefferson Academy',
        location: '29.7604,-95.3698', // Houston
        isActive: true
      },
      {
        username: 'admin_school5',
        password: 'password123',
        role: 'admin',
        school: 'Roosevelt Elementary',
        location: '33.7490,-84.3880', // Atlanta
        isActive: true
      }
    ];

    console.log('Adding sample schools...');

    for (const schoolData of sampleSchools) {
      // Check if school already exists
      const existingUser = await User.findOne({
        where: { username: schoolData.username }
      });

      if (existingUser) {
        console.log(`School ${schoolData.school} already exists, updating location...`);
        existingUser.location = schoolData.location;
        await existingUser.save();
      } else {
        // Create new school admin
        const newUser = await User.create(schoolData);
        console.log(`Created school: ${schoolData.school}`);
      }
    }

    // Add some sample scan history with different compliance levels
    console.log('Adding sample scan history...');

    const schools = await User.findAll({
      where: { role: 'admin' }
    });

    for (const school of schools) {
      // Add a sample scan for each school with different compliance levels
      const complianceLevels = ['GREEN', 'YELLOW', 'RED'];
      const randomCompliance = complianceLevels[Math.floor(Math.random() * complianceLevels.length)];
      
      // Create sample scan data
      const sampleScanData = {
        userId: school.id,
        school: school.school,
        timestamp: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000), // Random time in last 7 days
        scanResult: {
          totalCarb: randomCompliance === 'GREEN' ? 8 : randomCompliance === 'YELLOW' ? 15 : 25,
          sodium: randomCompliance === 'GREEN' ? 100 : randomCompliance === 'YELLOW' ? 150 : 250,
          satFat: randomCompliance === 'GREEN' ? 2 : randomCompliance === 'YELLOW' ? 4 : 6,
          transFat: randomCompliance === 'RED' ? 1 : 0,
          compliance: {
            totalCarb: randomCompliance === 'GREEN',
            sodium: randomCompliance === 'GREEN',
            satFat: randomCompliance === 'GREEN',
            transFat: randomCompliance === 'GREEN',
          },
          category: randomCompliance,
          detail: {
            totalCarb: randomCompliance,
            sodium: randomCompliance,
            satFat: randomCompliance,
            transFat: randomCompliance === 'RED' ? 'RED' : 'GREEN',
          }
        }
      };

      await ScanHistory.create(sampleScanData);
      console.log(`Added sample scan for ${school.school} with ${randomCompliance} compliance`);
    }

    console.log('Sample data added successfully!');
    process.exit(0);

  } catch (error) {
    console.error('Error adding sample data:', error);
    process.exit(1);
  }
}

addSampleSchools(); 