import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const app = express();
const PORT = process.env.PORT || 3000;

// CORS（允许来自本项目的文件预览页访问）
app.use(cors({ origin: true, credentials: true }));

// 解析 JSON 与 urlencoded 表单
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 准备上传目录
const uploadDir = path.resolve('./uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// 配置 multer（保存到本地 uploads/）
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, uploadDir); },
  filename: function (req, file, cb) {
    const ts = Date.now();
    const safe = file.originalname.replace(/\s+/g, '_');
    cb(null, `${ts}-${safe}`);
  }
});
const upload = multer({ storage });

// 健康检查
app.get('/health', (req, res) => res.json({ ok: true, ts: Date.now() }));

// 接收 JSON 示例
app.post('/api/json', (req, res) => {
  // req.body 为 JSON 对象
  res.json({ ok: true, type: 'json', received: req.body });
});

// 接收普通表单（application/x-www-form-urlencoded）
app.post('/api/form', (req, res) => {
  // req.body 为表单键值对
  res.json({ ok: true, type: 'urlencoded', received: req.body });
});

// 接收文件（multipart/form-data）—字段名 files（多文件）、可附带其他字段
app.post('/api/upload', upload.array('files', 10), (req, res) => {
  console.log(req.files);
  console.log(req.body);
  // req.files: 文件信息数组；req.body: 其他字段
  const files = (req.files || []).map(f => ({
    field: f.fieldname,
    name: f.originalname,
    mime: f.mimetype,
    size: f.size,
    path: f.path
  }));
  res.json({ ok: true, type: 'multipart', fields: req.body, files });
});

// 单端点（自动识别）：若是 multipart 则用 multer，否则按 JSON/urlencoded 处理
app.post('/api/submit', (req, res, next) => {
  if (req.is('multipart/form-data')) return upload.any()(req, res, next);
  return next();
}, (req, res) => {
  if (req.files && req.files.length) {
    const files = req.files.map(f => ({ name: f.originalname, size: f.size, path: f.path }));
    return res.json({ ok: true, type: 'multipart', fields: req.body, files });
  }
  // 根据 Content-Type 判定
  if (req.is('application/json')) return res.json({ ok: true, type: 'json', received: req.body });
  if (req.is('application/x-www-form-urlencoded')) return res.json({ ok: true, type: 'urlencoded', received: req.body });
  return res.status(415).json({ ok: false, message: 'Unsupported Media Type' });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
