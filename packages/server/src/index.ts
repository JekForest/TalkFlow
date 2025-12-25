import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import sessionRouter from './routes/session.js';
import logsRouter from './routes/logs.js';
import chatRouter from './routes/chat.js';
import http from 'http';
import setupWsProxy from './ws/proxy.js';

const app = express();

const PORT = process.env.Port ? Number(process.env.PORT) : 3000;

// 这个中间件会在所有响应中添加 CORS 头，允许跨域请求
app.use(cors());
// 限制请求体最大 2MB
app.use(express.json({ limit: '2mb' }));

// 服务监控和部署健康检查
app.get('health', (_req, res) => {
  res.json({ ok: true, ts: Date.now() });
});

// 所有以 /session 开头的请求都由 sessionRouter 处理
app.use('/session', sessionRouter);
app.use('/logs', logsRouter);
app.use('/chat', chatRouter);

// 注册一个 POST 请求的路由，用于接收客户端提交的数据
app.post('/screen-frame', (req, res) => {
  try {
    const { image_base64, width, height } = req.body || {};
    if (!image_base64 || typeof image_base64 !== 'string') {
      return res.status(400).json({ ok: false, error: 'invalid image' });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error('Error processing screen frame:', err);
    return res.status(500).json({ ok: false, error: 'Internal Server Error' });
  }
});

// 全局错误处理，必须有 4 个参数：(err, req, res, next)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ ok: false, error: 'Internal Server Error' });
});

const server = http.createServer(); // 将 Express 应用包装成原生 HTTP 服务器
setupWsProxy(server);
server.listen(PORT, () => {
  console.log(`TalkFlow is listening on http://localhost: ${PORT}`);
});
