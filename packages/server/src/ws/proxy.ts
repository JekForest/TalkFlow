import type { Server } from 'http';
import WebSocket, { WebSocketServer } from 'ws';

const setupWsProxy = (server: Server) => {
  const wss = new WebSocketServer({ server, path: '/realtime/ws' });

  wss.on('connection', (client, req) => {
    try {
      const apiKey = process.env.DASHSCOPE_API_KEY || process.env.OPENAI_API_KEY;

      if (!apiKey) {
        client.close(1008, 'missing api key');
        return;
      }

      const url = new URL(req.url || '', 'http://localhost');
      const model = (
        url.searchParams.get('model') ||
        process.env.REALTIME_MODEL ||
        'qwen3-omni-flash-realtime'
      ).trim();
      const baseUrl =
        process.env.REALTIME_BASE_URL || 'wss://dashscope.aliyuncs.com/api-ws/v1/realtime';
      const upStreamUrl = `${baseUrl}?model=${encodeURIComponent(model)}`;

      const headers: Record<string, string> = {
        // 我携带了一个访问令牌（token），服务器可以用它来识别和授权我。
        Authorization: `Bearer ${apiKey}`,
      };

      const upstream = new WebSocket(upStreamUrl, { headers });

      let pingTimer: NodeJS.Timeout | null = null;

      upstream.on('open', () => {
        // 每 20 秒执行一次，向服务器发送 ping 帧，保持连接活跃
        pingTimer = setInterval(() => {
          try {
            (upstream as any).ping?.();
          } catch {}
        }, 20000);

        // 连接成功后，通知客户端上游连接已建立
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: 'upstream.open' }));
        }
      });

      // 转发上游消息到客户端
      upstream.on('message', (data: any, isBinary: any) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(data, { binary: isBinary });
        }
      });

      upstream.on('error', err => {
        try {
          if (client.readyState === WebSocket.OPEN) {
            client.send(
              JSON.stringify({
                type: 'upstream.error',
                error: (err as any)?.message || 'upstream error',
              }),
            );
          }
          client.close(1011, 'upstream error');
        } catch {}
      });

      upstream.on('close', (code: any, reason: any) => {
        try {
          if (client.readyState === WebSocket.OPEN) {
            client.send(
              JSON.stringify({ type: 'upstream.close', code, reason: reason.toString() }),
            );
            client.close(code, reason.toString());
          }
        } catch {}
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
      });

      client.on('message', (data: any, isBinary: any) => {
        if (upstream.readyState === WebSocket.OPEN) {
          upstream.send(data, { binary: isBinary });
        }
      });

      client.on('close', () => {
        try {
          if (upstream.readyState === WebSocket.OPEN) {
            upstream.close(1000, 'client closed');
          }
        } catch {}

        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
      });

      client.on('error', () => {
        try {
          if (upstream.readyState === WebSocket.OPEN) {
            upstream.close(1011, 'client error');
          }
        } catch {}
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
      });
    } catch {
      try {
        client.close(1011, 'proxy init error');
      } catch {}
    }
  });
};

export default setupWsProxy;
