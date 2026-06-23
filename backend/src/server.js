const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const config = require('./config');
const db = require('./config/database');
const { initializeSocket } = require('./sockets/notificationSocket');

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: config.frontendUrl, credentials: true },
});

app.set('io', io);
initializeSocket(io);

const start = async () => {
  try {
    await db.query('SELECT NOW()');
    console.log('Database connected successfully');

    server.listen(config.port, () => {
      console.log(`Server running on port ${config.port} [${config.nodeEnv}]`);
      console.log(`WebSocket server ready`);
    });
  } catch (error) {
    const message = error.message || error.code || String(error);
    console.error('Failed to start server:', message);
    if (error.code === 'ECONNREFUSED') {
      console.error(
        '\nPostgreSQL is not reachable at %s:%s.\n' +
        'Start PostgreSQL, then create the database and run migrations:\n' +
        '  psql -U postgres -c "CREATE USER jobmatch WITH PASSWORD \'jobmatch_secret\';"\n' +
        '  psql -U postgres -c "CREATE DATABASE jobmatch_db OWNER jobmatch;"\n' +
        '  psql -U jobmatch -d jobmatch_db -f migrations/001_initial_schema.sql\n' +
        'Or start only the database with Docker:\n' +
        '  docker compose up -d postgres\n',
        config.db.host,
        config.db.port
      );
    }
    process.exit(1);
  }
};

start();

module.exports = server;
