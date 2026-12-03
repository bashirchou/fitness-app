const http = require('node:http');
const app = require('./app');
const { init } = require('./schema');
const { initRealtime } = require('./realtime');

const port = process.env.PORT || 8080;

init()
  .then(() => {
    const server = http.createServer(app);
    initRealtime(server);
    server.listen(port, () => console.log(`Fitness App API listening on ${port}`));
  })
  .catch((err) => {
    console.error('Failed to initialise database', err);
    process.exit(1);
  });
