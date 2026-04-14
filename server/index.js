const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const { router: assetsRouter } = require('./routes/assets');
const reportsRouter = require('./routes/reports');
const auditRouter = require('./routes/audit');

app.use('/api/assets', assetsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/audit', auditRouter);

// Serve frontend in production
app.use(express.static(path.join(__dirname, '../client/dist')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`IAS 16 PPE Server running on http://localhost:${PORT}`);
});
