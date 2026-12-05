const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
require('dotenv').config();

const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'elevate_super_secret_key_2026';

// Helper: Generate readable unique IDs (e.g., APP-8F3A9C, CERT-4D1B2E)
const generateId = (prefix) => {
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
};

// Middleware: Protect Admin Routes
const verifyAdmin = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Expects "Bearer <token>"

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
};

// ==========================================
// PUBLIC / CITIZEN ENDPOINTS
// ==========================================

// 1. Request Certificate
app.post('/api/applications', async (req, res) => {
  try {
    const { name, phone, gender, city, state } = req.body;

    // Validate required fields
    if (!name || !phone || !gender || !city || !state) {
      return res.status(400).json({
        success: false,
        message: 'All fields (name, phone, gender, city, state) are required.'
      });
    }

    const applicationId = generateId('APP');
    const status = 'Pending';

    await db.query(
      `INSERT INTO Applications (applicationId, name, phone, gender, city, state, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [applicationId, name.trim(), phone.trim(), gender.trim(), city.trim(), state.trim(), status]
    );

    return res.status(201).json({
      success: true,
      message: 'Certificate application submitted successfully.',
      applicationId,
      status
    });
  } catch (error) {
    console.error('Error submitting application:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 2. Track Application
app.get('/api/applications/track/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;

    const [rows] = await db.query(
      `SELECT applicationId, name, status, submittedAt FROM Applications WHERE applicationId = ?`,
      [applicationId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error('Error tracking application:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 3. Verify Certificate
app.get('/api/certificates/verify/:certificateId', async (req, res) => {
  try {
    const { certificateId } = req.params;

    const [rows] = await db.query(
      `SELECT c.certificateId, a.name, a.phone, c.issuedOn, c.status
       FROM Certificates c
       JOIN Applications a ON c.applicationId = a.applicationId
       WHERE c.certificateId = ?`,
      [certificateId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error('Error verifying certificate:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});


// ADMIN ENDPOINTS

// 4. Admin Login
app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required.' });
    }

    const [rows] = await db.query(
      `SELECT username, password FROM Admins WHERE username = ?`,
      [username]
    );

    if (rows.length === 0 || rows[0].password !== password) {
      return res.status(401).json({ success: false, message: 'Invalid login credentials' });
    }

    const token = jwt.sign({ username: rows[0].username }, JWT_SECRET, { expiresIn: '24h' });

    return res.status(200).json({
      success: true,
      message: 'Admin login successful',
      token
    });
  } catch (error) {
    console.error('Admin login error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 5. Admin List Applications
app.get('/api/admin/applications', verifyAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT * FROM Applications ORDER BY submittedAt DESC`);
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching applications:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 6. Admin Approve Application
app.patch('/api/admin/applications/:applicationId/approve', verifyAdmin, async (req, res) => {
  try {
    const { applicationId } = req.params;

    const [apps] = await db.query(
      `SELECT * FROM Applications WHERE applicationId = ?`,
      [applicationId]
    );

    if (apps.length === 0) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (apps[0].status === 'Approved') {
      return res.status(400).json({ success: false, message: 'Application is already approved' });
    }

    // Update application status to Approved
    await db.query(
      `UPDATE Applications SET status = 'Approved' WHERE applicationId = ?`,
      [applicationId]
    );

    // Create new certificate record
    const certificateId = generateId('CERT');
    await db.query(
      `INSERT INTO Certificates (certificateId, applicationId, status) VALUES (?, ?, 'Valid')`,
      [certificateId, applicationId]
    );

    return res.status(200).json({
      success: true,
      message: 'Application approved and certificate generated',
      applicationId,
      certificateId
    });
  } catch (error) {
    console.error('Error approving application:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 7. Admin Reject Application
app.patch('/api/admin/applications/:applicationId/reject', verifyAdmin, async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { reason } = req.body || {};

    const [apps] = await db.query(
      `SELECT * FROM Applications WHERE applicationId = ?`,
      [applicationId]
    );

    if (apps.length === 0) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    await db.query(
      `UPDATE Applications SET status = 'Rejected', reason = ? WHERE applicationId = ?`,
      [reason || null, applicationId]
    );

    return res.status(200).json({
      success: true,
      message: 'Application rejected',
      applicationId
    });
  } catch (error) {
    console.error('Error rejecting application:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 8. Admin List Certificates
app.get('/api/admin/certificates', verifyAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.certificateId, c.applicationId, a.name, a.phone, c.issuedOn, c.status
       FROM Certificates c
       JOIN Applications a ON c.applicationId = a.applicationId
       ORDER BY c.issuedOn DESC`
    );
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching certificates:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 9. Admin Revoke Certificate (GET method as specified in task sheet)
app.get('/api/admin/certificates/:certificateId/revoke', verifyAdmin, async (req, res) => {
  try {
    const { certificateId } = req.params;

    const [certs] = await db.query(
      `SELECT * FROM Certificates WHERE certificateId = ?`,
      [certificateId]
    );

    if (certs.length === 0) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    // Only update certificate status; leave Applications table unchanged
    await db.query(
      `UPDATE Certificates SET status = 'Revoked' WHERE certificateId = ?`,
      [certificateId]
    );

    return res.status(200).json({
      success: true,
      message: 'Certificate revoked',
      certificateId
    });
  } catch (error) {
    console.error('Error revoking certificate:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});