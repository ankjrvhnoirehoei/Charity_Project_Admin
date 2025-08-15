require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// Routes
const adminAuthRouter = require('./routes/adminAuth');
const dashboardRouter = require('./routes/dashboard');
const adminsManagement = require('./routes/adminsManagement');
const usersManagement = require('./routes/usersManagement');
const campaignsManagement = require('./routes/campaignsManagement');
const donationsManagement = require('./routes/donationsManagement');
const visualsManagement = require('./routes/visualsManagement');

const app = express();
app.use(cors(), express.json());

// mount routers
app.use('/admin/auth', adminAuthRouter);
app.use('/admin', dashboardRouter);
app.use('/admin/admins', adminsManagement);
app.use('/admin/users', usersManagement);
app.use('/admin/campaigns', campaignsManagement);
app.use('/admin/donations', donationsManagement);
app.use('/admin/visuals', visualsManagement);

// basic health
app.get('/', (req, res) => res.send('Admin API running'));

mongoose.connect(process.env.DB_URL)
  .then(() => console.log('====== MongoDB connected ======'))
  .catch(err => console.error(err));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`====== Server running on http://localhost:${port} ======`));
