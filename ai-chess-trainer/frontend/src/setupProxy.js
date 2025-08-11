/* CRA dev proxy for Ollama to avoid CORS issues */
const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    '/ollama',
    createProxyMiddleware({
      target: 'http://localhost:11434',
      changeOrigin: true,
      ws: true,
      pathRewrite: { '^/ollama': '' },
      logLevel: 'silent',
      onProxyReq(proxyReq) {
        // Ensure JSON content type for Ollama endpoints
        if (!proxyReq.getHeader('content-type')) {
          proxyReq.setHeader('content-type', 'application/json');
        }
      }
    })
  );
};
