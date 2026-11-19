import { createServer } from 'node:http';
createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json');
  if (request.url?.startsWith('/api/v2/posts')) {
    response.end(JSON.stringify({ status: 'success', data: { data: [{ id: 1, name: 'Tổ chức công việc mỗi ngày', description: 'Bài viết kiểm thử từ upstream cục bộ.', created_at: '2026-11-19T08:00:00Z' }] } }));
    return;
  }
  if (request.method === 'POST' && request.url === '/api/v2/contacts') {
    let body = '';
    for await (const part of request) body += part;
    const data = JSON.parse(body);
    response.statusCode = data.email === 'fail@example.test' ? 503 : 201;
    response.end(JSON.stringify({ status: response.statusCode === 201 ? 'success' : 'error' }));
    return;
  }
  response.statusCode = 404;
  response.end('{}');
}).listen(3199, '127.0.0.1');
