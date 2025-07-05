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

// GET /history - get scan history (admin: own school, superadmin: all or by school)
router.get('/history', authenticateToken, async (req, res) => {
  try {
    let where = {};
    if (req.user.role === 'admin') {
      where.school = req.user.school;
    } else if (req.user.role === 'superadmin' && req.query.school) {
      where.school = req.query.school;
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

// GET /schools - list all schools (superadmin only)
router.get('/schools', authenticateToken, async (req, res) => {
  if (req.user.role !== 'superadmin') return res.status(403).json({ error: 'Forbidden' });
  try {
    const schools = await User.findAll({
      where: { role: 'admin' },
      attributes: ['school', 'location'],
    });
    res.json(schools);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch schools', details: err.message });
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
    const { foodName } = req.body;
    const entry = await ScanHistory.findByPk(id);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    // Only allow if superadmin, or admin and owns the school
    if (
      req.user.role !== 'superadmin' &&
      !(req.user.role === 'admin' && entry.school === req.user.school)
    ) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    entry.foodName = foodName;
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

module.exports = router; 