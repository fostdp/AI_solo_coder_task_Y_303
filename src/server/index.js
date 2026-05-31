require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const logger = require('./middleware/logger');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const routes = require('./routes/index');
const { initDatabase } = require('./db/init');

const app = express();
const PORT = process.env.PORT || 3002;
const HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(logger);

app.use(express.static(path.join(__dirname, '../frontend')));
app.use(express.static(path.join(__dirname, '../../public')));

app.use('/api', routes);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '竹材防蛀模拟系统运行正常',
    version: '2.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/index.html'));
});

app.use(notFound);
app.use(errorHandler);

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, HOST, () => {
      console.log(`\n🚀 竹材防蛀模拟系统 v2.0.0`);
      console.log(`📡 服务器运行在: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
      console.log(`📊 API文档: http://localhost:${PORT}/api/health\n`);
    });
  } catch (err) {
    console.error('启动失败:', err.message);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  console.log('\n正在关闭服务器...');
  process.exit(0);
});

startServer();
