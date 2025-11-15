const express = require('express');
const { User, ScanHistory } = require('../models');
const { authenticateToken, generateToken } = require('../middleware/auth');

const router = express.Router();

// Login endpoint
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user by username
    const user = await User.findOne({ where: { username } });
    
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    const isValidPassword = await user.comparePassword(password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = generateToken(user);

    // Return user info (without password) and token
    const userResponse = {
      id: user.id,
      username: user.username,
      role: user.role,
      school: user.school,
      location: user.location
    };

    res.json({
      message: 'Login successful',
      user: userResponse,
      token
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Anonymous login endpoint
router.post('/anonymous', async (req, res) => {
  try {
    // Create or find anonymous user
    const [anonymousUser, created] = await User.findOrCreate({
      where: { 
        username: `anonymous_${Date.now()}`,
        role: 'anonymous'
      },
      defaults: {
        password: 'anonymous_password', // This will be hashed by the model hook
        role: 'anonymous'
      }
    });

    // Generate JWT token
    const token = generateToken(anonymousUser);

    const userResponse = {
      id: anonymousUser.id,
      username: anonymousUser.username,
      role: anonymousUser.role
    };

    res.json({
      message: 'Anonymous login successful',
      user: userResponse,
      token
    });

  } catch (error) {
    console.error('Anonymous login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userResponse = {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role,
      school: req.user.school,
      location: req.user.location
    };

    res.json({ user: userResponse });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Logout endpoint (client-side token removal)
router.post('/logout', authenticateToken, (req, res) => {
  res.json({ message: 'Logout successful' });
});

// GET /history - get scan history (admin: own school, superadmin: all or by school, anonymous: all when requested)
router.get('/history', authenticateToken, async (req, res) => {
  try {
    let where = {};
    if (req.user.role === 'admin') {
      where.school = req.user.school;
    } else if (req.user.role === 'superadmin' && req.query.school) {
      where.school = req.query.school;
    } else if (req.user.role === 'anonymous') {
      // Anonymous users can see all history when showing all schools
      // No where clause = all records
    }
    const history = await ScanHistory.findAll({
      where,
      order: [['timestamp', 'DESC']],
    });
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history', details: err.message });
  }
});

// GET /schools - list all schools (superadmin and anonymous when showing all schools)
router.get('/schools', authenticateToken, async (req, res) => {
  if (req.user.role !== 'superadmin' && req.user.role !== 'anonymous') return res.status(403).json({ error: 'Forbidden' });
  try {
    const schools = await User.findAll({
      where: { role: 'admin' },
      attributes: ['id', 'username', 'school', 'location', 'schoolHead', 'teacherInCharge', 'isActive', 'createdAt'],
      order: [['school', 'ASC']]
    });
    res.json(schools);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch schools', details: err.message });
  }
});

// GET /schools/:id - get school details (superadmin only)
router.get('/schools/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'superadmin') return res.status(403).json({ error: 'Forbidden' });
  try {
    const { ScanHistory } = require('../models');
    const school = await User.findOne({
      where: { 
        id: req.params.id,
        role: 'admin'
      },
      attributes: ['id', 'username', 'school', 'location', 'schoolHead', 'teacherInCharge', 'isActive', 'createdAt']
    });
    
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    // Get scan history for this school
    const history = await ScanHistory.findAll({
      where: { school: school.school },
      order: [['timestamp', 'DESC']],
      limit: 1
    });
    
    const lastScanDate = history.length > 0 ? history[0].timestamp : null;
    const scanCount = await ScanHistory.count({ where: { school: school.school } });
    
    res.json({
      ...school.toJSON(),
      scanCount,
      lastScanDate
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch school', details: err.message });
  }
});

// POST /schools/add - add new school (superadmin only)
router.post('/schools/add', authenticateToken, async (req, res) => {
  if (req.user.role !== 'superadmin') return res.status(403).json({ error: 'Forbidden' });
  
  try {
    const { username, password, school, location, schoolHead, teacherInCharge } = req.body;
    
    // Validation
    if (!username || !password || !school) {
      return res.status(400).json({ error: 'Username, password, and school name are required' });
    }
    
    // Check if username already exists
    const existingUser = await User.findOne({ where: { username } });
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    
    // Check if school name already exists
    const existingSchool = await User.findOne({ where: { school } });
    if (existingSchool) {
      return res.status(400).json({ error: 'School name already exists' });
    }
    
    // Create new school admin
    const newSchool = await User.create({
      username,
      password,
      role: 'admin',
      school,
      location: location || null,
      schoolHead: schoolHead || null,
      teacherInCharge: teacherInCharge || null,
      isActive: true
    });
    
    res.status(201).json({
      message: 'School added successfully',
      school: {
        id: newSchool.id,
        username: newSchool.username,
        school: newSchool.school,
        location: newSchool.location,
        schoolHead: newSchool.schoolHead,
        teacherInCharge: newSchool.teacherInCharge,
        isActive: newSchool.isActive
      }
    });
    
  } catch (err) {
    console.error('Error adding school:', err);
    res.status(500).json({ error: 'Failed to add school', details: err.message });
  }
});

// PUT /schools/:id - update school (superadmin only)
router.put('/schools/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'superadmin') return res.status(403).json({ error: 'Forbidden' });
  
  try {
    const { username, password, school, location, schoolHead, teacherInCharge, isActive } = req.body;
    
    const schoolUser = await User.findOne({
      where: { 
        id: req.params.id,
        role: 'admin'
      }
    });
    
    if (!schoolUser) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    // Check if username is being changed and if it already exists
    if (username && username !== schoolUser.username) {
      const existingUser = await User.findOne({ where: { username } });
      if (existingUser) {
        return res.status(400).json({ error: 'Username already exists' });
      }
    }
    
    // Check if school name is being changed and if it already exists
    if (school && school !== schoolUser.school) {
      const existingSchool = await User.findOne({ where: { school } });
      if (existingSchool) {
        return res.status(400).json({ error: 'School name already exists' });
      }
    }
    
    // Update fields
    const updateData = {};
    if (username) updateData.username = username;
    if (password) updateData.password = password;
    if (school) updateData.school = school;
    if (location !== undefined) updateData.location = location;
    if (schoolHead !== undefined) updateData.schoolHead = schoolHead;
    if (teacherInCharge !== undefined) updateData.teacherInCharge = teacherInCharge;
    if (isActive !== undefined) updateData.isActive = isActive;
    
    await schoolUser.update(updateData);
    
    res.json({
      message: 'School updated successfully',
      school: {
        id: schoolUser.id,
        username: schoolUser.username,
        school: schoolUser.school,
        location: schoolUser.location,
        schoolHead: schoolUser.schoolHead,
        teacherInCharge: schoolUser.teacherInCharge,
        isActive: schoolUser.isActive
      }
    });
    
  } catch (err) {
    console.error('Error updating school:', err);
    res.status(500).json({ error: 'Failed to update school', details: err.message });
  }
});

// DELETE /schools/:id - delete school (superadmin only)
router.delete('/schools/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'superadmin') return res.status(403).json({ error: 'Forbidden' });
  
  try {
    const schoolUser = await User.findOne({
      where: { 
        id: req.params.id,
        role: 'admin'
      }
    });
    
    if (!schoolUser) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    // Check if school has any scan history
    const { ScanHistory } = require('../models');
    const scanCount = await ScanHistory.count({
      where: { school: schoolUser.school }
    });
    
    if (scanCount > 0) {
      return res.status(400).json({ 
        error: `Cannot delete school. It has ${scanCount} scan history entries. Consider deactivating instead.` 
      });
    }
    
    await schoolUser.destroy();
    
    res.json({
      message: 'School deleted successfully'
    });
    
  } catch (err) {
    console.error('Error deleting school:', err);
    res.status(500).json({ error: 'Failed to delete school', details: err.message });
  }
});

// GET /map/schools - get schools with compliance data for map
router.get('/map/schools', authenticateToken, async (req, res) => {
  try {
    // Get all schools (admin users)
    const schools = await User.findAll({
      where: { role: 'admin' },
      attributes: ['school', 'location'],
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
        // Expected format: "latitude, longitude" (e.g., "14.5995, 120.9842")
        let coordinates = null;
        if (school.location) {
          try {
            const parts = school.location.split(',').map(coord => coord.trim());
            if (parts.length >= 2) {
              const lat = parseFloat(parts[0]);
              const lng = parseFloat(parts[1]);
              
              // Validate coordinates are valid numbers and within valid ranges
              if (!isNaN(lat) && !isNaN(lng) && 
                  lat >= -90 && lat <= 90 && 
                  lng >= -180 && lng <= 180) {
                coordinates = { latitude: lat, longitude: lng };
              } else {
                console.warn(`Invalid coordinates for school ${school.school}: lat=${lat}, lng=${lng}`);
              }
            } else {
              console.warn(`Location format invalid for school ${school.school}: "${school.location}" (expected "lat, lng")`);
            }
          } catch (error) {
            console.error(`Error parsing location for school ${school.school}:`, error);
          }
        } else {
          console.warn(`School ${school.school} has no location data`);
        }

        return {
          school: school.school,
          coordinates,
          compliance,
          lastScanDate,
        };
      })
    );

    res.json(schoolsWithCompliance);
  } catch (err) {
    console.error('Map schools error:', err);
    res.status(500).json({ error: 'Failed to fetch map data', details: err.message });
  }
});

// PATCH /history/:id - update foodName for a scan history entry
router.patch('/history/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { foodName, productCategory } = req.body;
    const entry = await ScanHistory.findByPk(id);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    // Only allow if superadmin, or admin and owns the school
    if (
      req.user.role !== 'superadmin' &&
      !(req.user.role === 'admin' && entry.school === req.user.school)
    ) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (typeof foodName === 'string') {
      entry.foodName = foodName;
    }
    if (typeof productCategory === 'string') {
      entry.productCategory = productCategory;
    }
    await entry.save();
    res.json({ success: true, entry });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update entry', details: err.message });
  }
});

// DELETE /history/bulk - delete multiple scan history entries
router.delete('/history/bulk', authenticateToken, async (req, res) => {
  try {
    const { ids } = req.body;
    
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Invalid or empty ids array' });
    }

    // Get all entries to check permissions
    const entries = await ScanHistory.findAll({
      where: { id: ids }
    });

    if (entries.length === 0) {
      return res.status(404).json({ error: 'No entries found' });
    }

    // Check permissions for each entry
    for (const entry of entries) {
      if (
        req.user.role !== 'superadmin' &&
        !(req.user.role === 'admin' && entry.school === req.user.school)
      ) {
        return res.status(403).json({ 
          error: 'Forbidden: You can only delete entries from your own school' 
        });
      }
    }

    // Delete the entries
    const deletedCount = await ScanHistory.destroy({
      where: { id: ids }
    });

    res.json({ 
      success: true, 
      message: `Successfully deleted ${deletedCount} entries`,
      deletedCount 
    });

  } catch (err) {
    console.error('Bulk delete error:', err);
    res.status(500).json({ error: 'Failed to delete entries', details: err.message });
  }
});

// GET /export - export scan history as Excel file
router.get('/export', authenticateToken, async (req, res) => {
  try {
    const XLSX = require('xlsx');
    const { schools } = req.query; // Comma-separated school names for superadmin
    
    let schoolList = [];
    if (req.user.role === 'superadmin' && schools) {
      // Parse comma-separated school names
      schoolList = schools.split(',').map(s => s.trim()).filter(s => s);
    } else if (req.user.role === 'admin') {
      // Admin can only export their own school
      if (!req.user.school) {
        return res.status(400).json({ error: 'Admin user must have a school assigned' });
      }
      schoolList = [req.user.school];
    } else {
      return res.status(403).json({ error: 'Forbidden: Export not available for this role' });
    }

    if (schoolList.length === 0) {
      return res.status(400).json({ error: 'No schools selected' });
    }

    // Create a new workbook
    const workbook = XLSX.utils.book_new();

    // For each school, create a sheet
    for (const schoolName of schoolList) {
      // Fetch history for this school
      const history = await ScanHistory.findAll({
        where: { school: schoolName },
        order: [['timestamp', 'DESC']],
      });

      // Prepare data for Excel
      const excelData = history.map(entry => {
        const scanResult = entry.scanResult || {};
        const productCategory = entry.productCategory || scanResult.productCategory || 'N/A';
        
        // Determine color/status from scanResult.category (overall compliance)
        let colorStatus = 'UNKNOWN';
        const overallCategory = scanResult.category;
        if (overallCategory === 'GREEN' || overallCategory === 'YELLOW' || overallCategory === 'RED') {
          colorStatus = overallCategory;
        } else {
          // Fallback: try to infer from individual compliance values
          const compliance = scanResult.compliance;
          if (compliance && typeof compliance === 'object') {
            const greenCount = Object.values(compliance).filter(v => v === true).length;
            if (greenCount >= 3) colorStatus = 'GREEN';
            else if (greenCount >= 2) colorStatus = 'YELLOW';
            else if (greenCount >= 1) colorStatus = 'YELLOW';
            else colorStatus = 'RED';
          }
        }

        // Extract nutrient values
        // Note: Field names match the scan result structure (totalCarb, satFat, not totalCarbohydrates, saturatedFat)
        const nutrients = [];
        if (scanResult.servingSize) nutrients.push(`Serving Size: ${scanResult.servingSize}`);
        if (scanResult.calories !== undefined) nutrients.push(`Calories: ${scanResult.calories}`);
        if (scanResult.totalFat !== undefined) nutrients.push(`Total Fat: ${scanResult.totalFat}g`);
        // Use satFat (not saturatedFat) - this is the actual field name in scan results
        if (scanResult.satFat !== undefined && scanResult.satFat !== null) nutrients.push(`Saturated Fat: ${scanResult.satFat}g`);
        if (scanResult.transFat !== undefined && scanResult.transFat !== null) nutrients.push(`Trans Fat: ${scanResult.transFat}g`);
        if (scanResult.cholesterol !== undefined) nutrients.push(`Cholesterol: ${scanResult.cholesterol}mg`);
        if (scanResult.sodium !== undefined && scanResult.sodium !== null) nutrients.push(`Sodium: ${scanResult.sodium}mg`);
        // Use totalCarb (not totalCarbohydrates) - this is the actual field name in scan results
        if (scanResult.totalCarb !== undefined && scanResult.totalCarb !== null) nutrients.push(`Total Carbohydrates: ${scanResult.totalCarb}g`);
        if (scanResult.dietaryFiber !== undefined) nutrients.push(`Dietary Fiber: ${scanResult.dietaryFiber}g`);
        if (scanResult.sugars !== undefined) nutrients.push(`Sugars: ${scanResult.sugars}g`);
        if (scanResult.protein !== undefined) nutrients.push(`Protein: ${scanResult.protein}g`);

        return {
          'Date & Time': entry.timestamp ? new Date(entry.timestamp).toLocaleString() : 'N/A',
          'Product Name': entry.foodName || 'N/A',
          'Category': productCategory,
          'Nutrient Values': nutrients.join('; '),
          'Color/Status': colorStatus,
        };
      });

      // If no data, add a row indicating no records
      if (excelData.length === 0) {
        excelData.push({
          'Date & Time': 'N/A',
          'Product Name': 'No records found',
          'Category': 'N/A',
          'Nutrient Values': 'N/A',
          'Color/Status': 'N/A',
        });
      }

      // Create worksheet from data
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      
      // Set column widths
      worksheet['!cols'] = [
        { wch: 20 }, // Date & Time
        { wch: 30 }, // Product Name
        { wch: 15 }, // Category
        { wch: 50 }, // Nutrient Values
        { wch: 15 }, // Color/Status
      ];

      // Add worksheet to workbook with school name as sheet name
      // Excel sheet names are limited to 31 characters
      const sheetName = schoolName.length > 31 ? schoolName.substring(0, 31) : schoolName;
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    }

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // Set response headers for file download
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = req.user.role === 'superadmin' 
      ? `ScanHistory_${dateStr}.xlsx`
      : `ScanHistory_${req.user.school || 'Unknown'}_${dateStr}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(excelBuffer);

  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Failed to export data', details: err.message });
  }
});

module.exports = router; 