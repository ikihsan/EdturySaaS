const next = require('next');
const http = require('http');

const port = process.env.PORT || 3000;
const app = next({ dev: false, dir: '.' });
const handle = app.getRequestHandler();

app.prepare()
  .then(() => {
    const server = http.createServer((req, res) => handle(req, res));
    server.listen(port, (err) => {
      if (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
      }
      console.log(`> Next.js server ready on port ${port}`);
    });
  })
  .catch((err) => {
    console.error('Error preparing Next app:', err);
    process.exit(1);
  });
