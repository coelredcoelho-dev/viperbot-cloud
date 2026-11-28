const axios = require('axios');
const config = require('../api/config.json');

const LOCAL_PORT = process.env.PORT || process.env.VIPER_API_PORT || config.port || 3030;
const BASE_URL = (process.env.VIPER_API_URL || `http://127.0.0.1:${LOCAL_PORT}`).replace(/\/$/, '');
const API_KEY = process.env.VIPER_API_KEY || config.apiKey || 'viperbot2026';

async function apiGetJson(endpoint, params = {}, timeout = 30000) {
  const { data } = await axios.get(`${BASE_URL}${endpoint}`, {
    params: { ...params, apikey: API_KEY },
    timeout
  });
  return data;
}

async function apiGetBuffer(endpoint, params = {}, timeout = 120000) {
  const res = await axios.get(`${BASE_URL}${endpoint}`, {
    params: { ...params, apikey: API_KEY },
    responseType: 'arraybuffer',
    timeout
  });
  return {
    buffer: Buffer.from(res.data),
    contentType: res.headers['content-type'] || '',
    filename: res.headers['x-filename'] || ''
  };
}

async function apiPostMedia(endpoint, buffer, params = {}, timeout = 60000) {
  const res = await axios.post(`${BASE_URL}${endpoint}`, buffer, {
    params: { ...params, apikey: API_KEY },
    headers: { 'Content-Type': 'application/octet-stream' },
    responseType: 'arraybuffer',
    timeout
  });
  return Buffer.from(res.data);
}

module.exports = { apiGetJson, apiGetBuffer, apiPostMedia, BASE_URL, API_KEY };
