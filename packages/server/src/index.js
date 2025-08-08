require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const itemsRouter = require('./routes/items');

const app = express();
app.use(cors(), express.json());

mongoose.connect(process.env.DB_URL)
  .then(() => console.log('====== MongoDB connected ======'))
  .catch(err => console.error(err));

app.use('/api/items', itemsRouter);

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`====== Server running on http://localhost:${port} ======`));
