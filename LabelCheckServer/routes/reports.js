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

// Rate limiting for spam prevention
const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 3, // limit each IP to 3 reports per 15 minutes
  message: {
    error: 'Too many reports submitted. Please wait 15 minutes before submitting another report.'
  },
  standardHeaders: true,
  legacyHeaders: false,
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
      captchaToken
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