const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { program } = require('commander');
const superagent = require('superagent');

program
  .requiredOption('-h, --host <host>', 'адреса сервера')
  .requiredOption('-p, --port <port>', 'порт сервера')
  .requiredOption('-c, --cache <path>', 'шлях до директорії з кешем');

program.parse(process.argv);
const options = program.opts();

async function initCacheDirectory() {
  try {
    await fs.mkdir(options.cache, { recursive: true });
  } catch (err) {
    console.error('Помилка при створенні директорії кешу:', err);
    process.exit(1);
  }
}

const server = http.createServer(async (req, res) => {
  const code = req.url.slice(1);
  
  if (!code) {
    res.writeHead(400);
    return res.end('Please provide an HTTP status code in the URL');
  }

  const filePath = path.join(options.cache, `${code}.jpg`);

  if (req.method === 'GET') {
    try {
      const image = await fs.readFile(filePath);
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      res.end(image);
    } catch (err) {
      try {
        const response = await superagent.get(`https://http.cat/${code}`);
        const imageBuffer = response.body;
        
        await fs.writeFile(filePath, imageBuffer);
        
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        res.end(imageBuffer);
      } catch (fetchErr) {
        res.writeHead(404);
        res.end('Not Found');
      }
    }
  } 
  else if (req.method === 'PUT') {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', async () => {
      const buffer = Buffer.concat(chunks);
      try {
        await fs.writeFile(filePath, buffer);
        res.writeHead(201);
        res.end('Created');
      } catch (err) {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
    });
  } 
  else if (req.method === 'DELETE') {
    try {
      await fs.unlink(filePath);
      res.writeHead(200);
      res.end('Deleted');
    } catch (err) {
      res.writeHead(404);
      res.end('Not Found');
    }
  } 
  else {
    res.writeHead(405);
    res.end('Method Not Allowed');
  }
});

initCacheDirectory().then(() => {
  server.listen(options.port, options.host, () => {
    console.log(`Server running at http://${options.host}:${options.port}/`);
    console.log(`Cache directory: ${options.cache}`);
  });
});