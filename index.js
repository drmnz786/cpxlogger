// CPXLogger - Multi-Platform Webhook Logger and Dashboard
const express = require('express');
const crypto = require('crypto');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json({ verify: verifyRequestSignature }));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// In-memory storage for demo (use database in production)
let webhookLogs = [];
let earningsData = {
  total: 0,
  byPlatform: {
    bitlabs: 0,
    freecash: 0,
    prizerebel: 0,
    cpx: 0,
    pollfish: 0
  },
  byHour: Array(24).fill(0)
};

// Configuration
const CONFIG = {
  secretKey: process.env.SECRET_KEY || 'your-secret-key-here',
  allowedIps: process.env.ALLOWED_IPS ? process.env.ALLOWED_IPS.split(',') : [],
  enableDashboard: process.env.ENABLE_DASHBOARD !== 'false'
};

// Verify request signature for security
function verifyRequestSignature(req, res, buf, encoding) {
  const signature = req.headers['x-signature'];
  
  if (!signature) {
    console.warn('Missing signature header');
    return;
  }
  
  const expectedSignature = crypto
    .createHmac('sha256', CONFIG.secretKey)
    .update(buf)
    .digest('hex');
  
  if (signature !== expectedSignature) {
    throw new Error('Invalid signature');
  }
}

// Webhook endpoint
app.post('/webhook', (req, res) => {
  try {
    const { platform, user_id, amount, transaction_id, offer_id } = req.body;
    
    // Validate required fields
    if (!platform || !user_id || !amount || !transaction_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Create log entry
    const logEntry = {
      id: crypto.randomBytes(8).toString('hex'),
      timestamp: new Date().toISOString(),
      platform,
      user_id,
      amount: parseFloat(amount),
      transaction_id,
      offer_id: offer_id || 'N/A',
      ip: req.ip
    };
    
    // Add to logs (limit to 1000 entries)
    webhookLogs.unshift(logEntry);
    if (webhookLogs.length > 1000) {
      webhookLogs = webhookLogs.slice(0, 1000);
    }
    
    // Update earnings data
    earningsData.total += logEntry.amount;
    
    if (earningsData.byPlatform[platform] !== undefined) {
      earningsData.byPlatform[platform] += logEntry.amount;
    }
    
    const hour = new Date().getHours();
    earningsData.byHour[hour] += logEntry.amount;
    
    console.log(`Webhook processed: ${platform} - $${amount} - ${user_id}`);
    
    res.status(200).json({ status: 'success', id: logEntry.id });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Dashboard endpoints
app.get('/api/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  const page = parseInt(req.query.page) || 1;
  const platform = req.query.platform;
  
  let filteredLogs = webhookLogs;
  
  if (platform && platform !== 'all') {
    filteredLogs = filteredLogs.filter(log => log.platform === platform);
  }
  
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const paginatedLogs = filteredLogs.slice(startIndex, endIndex);
  
  res.json({
    logs: paginatedLogs,
    total: filteredLogs.length,
    page,
    totalPages: Math.ceil(filteredLogs.length / limit)
  });
});

app.get('/api/stats', (req, res) => {
  // Calculate additional stats
  const hourlyEarnings = earningsData.byHour.map((amount, hour) => ({
    hour,
    amount
  }));
  
  const platformEarnings = Object.entries(earningsData.byPlatform).map(([platform, amount]) => ({
    platform,
    amount
  }));
  
  res.json({
    totalEarnings: earningsData.total,
    hourlyEarnings,
    platformEarnings,
    totalWebhooks: webhookLogs.length
  });
});

// Serve dashboard
if (CONFIG.enableDashboard) {
  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`CPXLogger server running on port ${PORT}`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/webhook`);
  
  if (CONFIG.enableDashboard) {
    console.log(`Dashboard: http://localhost:${PORT}`);
  }
});

module.exports = app;