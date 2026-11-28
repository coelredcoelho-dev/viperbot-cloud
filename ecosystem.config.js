module.exports = {
  apps: [
    {
      name: 'viperbot',
      script: 'index.js',
      restart_delay: 4000,
      max_restarts: 999,
      env: {
        NODE_ENV: 'production'
      }
    }
  ]
};
