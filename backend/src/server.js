const app = require('./app');
const { init } = require('./schema');

const port = process.env.PORT || 8080;

init()
  .then(() => app.listen(port, () => console.log(`Fitness App API listening on ${port}`)))
  .catch((err) => {
    console.error('Failed to initialise database', err);
    process.exit(1);
  });
