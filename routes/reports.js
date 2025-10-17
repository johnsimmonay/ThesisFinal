const express = require('express');
const router = express.Router();
const { Report, User } = require('../models');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken } = require('../middleware/auth');

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../uploads/reports');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'report-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

// Enhanced rate limiting for spam prevention
const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req) => {
    // Different limits based on user type
    const userRole = req.body.userRole || 'anonymous';
    if (userRole === 'anonymous') return 2; // Guest users: 2 reports per 15 minutes
    if (userRole === 'admin') return 5; // School admins: 5 reports per 15 minutes
    if (userRole === 'superadmin') return 10; // Superadmins: 10 reports per 15 minutes
    return 3; // Default: 3 reports per 15 minutes
  },
  message: {
    error: 'Too many reports submitted. Please wait 15 minutes before submitting another report.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Use phone number as key for better tracking
    return req.body.phoneNumber || req.ip;
  },
});

// Get all schools for search
router.get('/schools', async (req, res) => {
  try {
    const schools = await User.findAll({
      where: { role: 'admin' },
      attributes: ['school', 'location'],
      order: [['school', 'ASC']]
    });
    
    res.json(schools);
  } catch (error) {
    console.error('Error fetching schools:', error);
    res.status(500).json({ error: 'Failed to fetch schools' });
  }
});

// Search schools by name
router.get('/schools/search', async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.length < 2) {
      return res.json([]);
    }
    
    const schools = await User.findAll({
      where: {
        role: 'admin',
        school: {
          [require('sequelize').Op.iLike]: `%${query}%`
        }
      },
      attributes: ['school', 'location'],
      order: [['school', 'ASC']],
      limit: 10
    });
    
    res.json(schools);
  } catch (error) {
    console.error('Error searching schools:', error);
    res.status(500).json({ error: 'Failed to search schools' });
  }
});

// Submit a new report (with rate limiting and image upload)
router.post('/submit', reportLimiter, upload.single('image'), async (req, res) => {
  try {
    const {
      reporterName,
      schoolName,
      phoneNumber,
      productName,
      scanResult,
      userRole
    } = req.body;

    // Basic validation
    if (!schoolName || !phoneNumber || !productName || !scanResult) {
      return res.status(400).json({
        error: 'Missing required fields: schoolName, phoneNumber, productName, scanResult'
      });
    }

    // Validate Philippine phone number format
    const phoneRegex = /^(\+63|0)9\d{9}$/;
    if (!phoneRegex.test(phoneNumber)) {
      return res.status(400).json({
        error: 'Please enter a valid Philippine phone number (e.g., +639123456789 or 09123456789)'
      });
    }

    // Validate scan result has RED category
    const scanData = JSON.parse(scanResult);
    if (scanData.category !== 'RED') {
      return res.status(400).json({
        error: 'Reports can only be submitted for RED category products'
      });
    }

    // Check if image was uploaded
    if (!req.file) {
      return res.status(400).json({
        error: 'Product image is required'
      });
    }

    // Verify school exists in database
    const schoolExists = await User.findOne({
      where: {
        role: 'admin',
        school: schoolName
      }
    });

    if (!schoolExists) {
      return res.status(400).json({
        error: 'Selected school not found in our database'
      });
    }

    // Check for duplicate reports (same phone, same school, same product within 24 hours)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const duplicateReport = await Report.findOne({
      where: {
        phoneNumber: phoneNumber,
        schoolName: schoolName,
        productName: productName,
        createdAt: {
          [require('sequelize').Op.gte]: twentyFourHoursAgo
        }
      }
    });

    if (duplicateReport) {
      return res.status(400).json({
        error: 'A similar report for this product at this school has already been submitted within the last 24 hours. Please check if your report has already been processed.'
      });
    }

    // Create the report
    const report = await Report.create({
      reporterName: reporterName || null,
      schoolName,
      phoneNumber,
      productName,
      imageUrl: req.file.filename, // Store filename, we'll serve it from uploads/reports/
      scanResult: scanData,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      reportDate: new Date()
    });

    res.status(201).json({
      message: 'Report submitted successfully',
      reportId: report.id
    });

  } catch (error) {
    console.error('Error submitting report:', error);
    
    // Clean up uploaded file if report creation failed
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error deleting uploaded file:', err);
      });
    }
    
    res.status(500).json({
      error: 'Failed to submit report. Please try again.'
    });
  }
});

// Get report image
router.get('/image/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    const imagePath = path.join(__dirname, '../uploads/reports', filename);
    
    if (fs.existsSync(imagePath)) {
      res.sendFile(imagePath);
    } else {
      res.status(404).json({ error: 'Image not found' });
    }
  } catch (error) {
    console.error('Error serving report image:', error);
    res.status(500).json({ error: 'Failed to serve image' });
  }
});

// Get all reports (superadmin only)
router.get('/', authenticateToken, async (req, res) => {
  try {
    // Check if user is superadmin
    if (!req.user || req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Access denied. Superadmin only.' });
    }

    const { status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (status && status !== 'all') {
      whereClause.status = status;
    }

    const reports = await Report.findAndCountAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      reports: reports.rows,
      total: reports.count,
      page: parseInt(page),
      totalPages: Math.ceil(reports.count / limit)
    });

  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// Update report status (superadmin only)
router.patch('/:id/status', authenticateToken, async (req, res) => {
  try {
    // Check if user is superadmin
    if (!req.user || req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Access denied. Superadmin only.' });
    }

    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const report = await Report.findByPk(id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    await report.update({
      status,
      adminNotes: adminNotes || null
    });

    res.json({
      message: 'Report status updated successfully',
      report
    });

  } catch (error) {
    console.error('Error updating report status:', error);
    res.status(500).json({ error: 'Failed to update report status' });
  }
});

// Delete a report (superadmin only)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Access denied. Superadmin only.' });
    }

    const { id } = req.params;
    const report = await Report.findByPk(id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    // Try to remove associated image file
    try {
      const imagePath = path.join(__dirname, '../uploads/reports', report.imageUrl);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    } catch (e) {
      console.warn('Failed to delete report image file:', e.message);
    }

    await report.destroy();
    res.json({ success: true, message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({ error: 'Failed to delete report' });
  }
});

// Validate location for guest users
router.post('/validate-location', async (req, res) => {
  try {
    const { latitude, longitude } = req.body;
    
    if (!latitude || !longitude) {
      return res.status(400).json({
        error: 'Location coordinates are required'
      });
    }

    // Get all schools
    const schools = await User.findAll({
      where: { role: 'admin' },
      attributes: ['school', 'location'],
    });

    // Find nearest school within 500 meters
    const MAX_DISTANCE_METERS = 500;
    let nearestSchool = null;
    let minDistance = Infinity;

    for (const school of schools) {
      if (school.location) {
        try {
          const [schoolLat, schoolLng] = school.location.split(',').map(coord => parseFloat(coord.trim()));
          if (!isNaN(schoolLat) && !isNaN(schoolLng)) {
            // Calculate distance using Haversine formula
            const R = 6371e3; // Earth's radius in meters
            const φ1 = (latitude * Math.PI) / 180;
            const φ2 = (schoolLat * Math.PI) / 180;
            const Δφ = ((schoolLat - latitude) * Math.PI) / 180;
            const Δλ = ((schoolLng - longitude) * Math.PI) / 180;

            const a =
              Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

            const distance = R * c; // Distance in meters

            if (distance <= MAX_DISTANCE_METERS && distance < minDistance) {
              minDistance = distance;
              nearestSchool = school;
            }
          }
        } catch (error) {
          console.error(`Error parsing location for school ${school.school}:`, error);
        }
      }
    }

    if (!nearestSchool) {
      return res.status(400).json({
        error: `No registered schools found within ${MAX_DISTANCE_METERS} meters of your location. Please ensure you are at a school canteen to submit reports.`
      });
    }

    res.json({
      isValid: true,
      nearestSchool: {
        school: nearestSchool.school,
        location: nearestSchool.location
      },
      distance: Math.round(minDistance)
    });

  } catch (error) {
    console.error('Location validation error:', error);
    res.status(500).json({
      error: 'Failed to validate location'
    });
  }
});

// Get report statistics (superadmin only)
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    // Check if user is superadmin
    if (!req.user || req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Access denied. Superadmin only.' });
    }

    const totalReports = await Report.count();
    const pendingReports = await Report.count({ where: { status: 'pending' } });
    const reviewedReports = await Report.count({ where: { status: 'reviewed' } });
    const resolvedReports = await Report.count({ where: { status: 'resolved' } });
    const dismissedReports = await Report.count({ where: { status: 'dismissed' } });

    // Reports by school
    const reportsBySchool = await Report.findAll({
      attributes: [
        'schoolName',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      group: ['schoolName'],
      order: [[require('sequelize').fn('COUNT', require('sequelize').col('id')), 'DESC']],
      limit: 10
    });

    res.json({
      total: totalReports,
      pending: pendingReports,
      reviewed: reviewedReports,
      resolved: resolvedReports,
      dismissed: dismissedReports,
      bySchool: reportsBySchool
    });

  } catch (error) {
    console.error('Error fetching report statistics:', error);
    res.status(500).json({ error: 'Failed to fetch report statistics' });
  }
});

module.exports = router; 