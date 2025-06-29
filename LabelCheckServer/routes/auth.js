const express = require('express');
const { User } = require('../models');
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

module.exports = router; 