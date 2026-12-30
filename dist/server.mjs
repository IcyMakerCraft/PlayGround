import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';

const root = process.cwd();
const port = Number(process.env.PORT || 3000);
const key = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || '';
const imageModel = process.env.GOOGLE_IMAGE_MODEL || 'gemini-nano-banana-3';
const textModel = process.env.GOOGLE_TEXT_MODEL || 'gemini-2.5-flash';

const mime = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.mp4':'video/mp4' };

async function json(res, status, body) {
  res.writeHead(status, { 'Content-Type':'application/json', 'Cache-Control':'no-store' });
  res.end(JSON.stringify(body));
}

async function googleInteractions(body) {
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'x-goog-api-key':key, 'Content-Type':'application/json', 'Api-Revision':'2026-05-20' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(300000)
  });
  const text = await response.text();
  let data = {};
  try { data = JSON.parse(text); } catch {}
  if (!response.ok) {
    const message = data.error?.message || data.message || text || `Google API returned ${response.status}`;
    throw new Error(message);
  }
  return data;
}

function extractImages(data) {
  const found = [];
  const seen = new Set();
  function add(content) {
    const mimeType = content.mime_type || content.mimeType || 'image/png';
    let encoded = content.data;
    if (!encoded && typeof content.image_url === 'string') {
      const match = content.image_url.match(/^data:([^;]+);base64,(.+)$/s);
      if (match) { mimeType = match[1]; encoded = match[2]; }
    }
    if (encoded && !seen.has(encoded)) { seen.add(encoded); found.push({ mime:mimeType, data:encoded }); }
  }
  if (data.output_image?.data) add(data.output_image);
  for (const step of data.steps || []) {
    for (const content of step.content || []) {
      if (content.type === 'image' || content.type === 'image_url' || content.mime_type?.startsWith('image/')) add(content);
    }
  }
  for (const content of data.outputs || []) {
    if (content.type === 'image' || content.mime_type?.startsWith('image/')) add(content);
  }
  return found;
}

function dataUrl(image) { return `data:${image.mime};base64,${image.data}`; }

async function readJson(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  if (body.length > 2_000_000) throw new Error('Request is too large');
  return body ? JSON.parse(body) : {};
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/config') {
      return json(res, 200, { configured:Boolean(key), imageModel, demo:Boolean(!key) });
    }

    if (url.pathname === '/api/enhance' && req.method === 'POST') {
      if (!key) return json(res, 503, { error:'Google API key is not configured.' });
      const { prompt='' } = await readJson(req);
      const data = await googleInteractions({ model:textModel, input:[{ type:'text', text:`Enhance this creative image prompt for the highest visual quality. Preserve the user's intent, add composition, lighting, material, atmosphere, and camera details, but do not add subjects unrelated to the prompt. Return only the enhanced prompt:\n\n${prompt}` }] });
      const enhanced = data.output_text || data.steps?.flatMap(s => s.content || []).find(c => c.type === 'text')?.text;
      return json(res, 200, { prompt:enhanced || prompt });
    }

    if (url.pathname === '/api/generate/image' && req.method === 'POST') {
      if (!key) return json(res, 503, { error:'Google API key is not configured. Set GOOGLE_API_KEY or GEMINI_API_KEY on the server.' });
      const { prompt='', style='', ratio='16:9' } = await readJson(req);
      if (!prompt.trim()) return json(res, 400, { error:'Prompt is required.' });
      const enhanced = `${prompt.trim()}, ${style ? style + ' visual style' : 'cinematic visual style'}, professional composition, detailed lighting, premium quality`;
      const data = await googleInteractions({ model:imageModel, input:[{ type:'text', text:enhanced }], response_format:{ type:'image', mime_type:'image/png', aspect_ratio:ratio, image_size:'1K' } });
      const images = extractImages(data).map(dataUrl);
      if (!images.length) throw new Error('Google did not return image data. Check that the Nano Banana model is enabled for this API key and account.');
      return json(res, 200, { images });
    }

    if (url.pathname === '/api/generate/video' && req.method === 'POST') {
      if (!key) return json(res, 503, { error:'Google API key is not configured. Set GOOGLE_API_KEY or GEMINI_API_KEY on the server.' });
      const { prompt='', duration='5 seconds', ratio='16:9' } = await readJson(req);
      if (!prompt.trim()) return json(res, 400, { error:'Prompt is required.' });
      return json(res, 501, { error:'Gemini Omni Flash video generation is supported in the API but needs the exact account-enabled model and response format. Set GOOGLE_VIDEO_MODEL, then this endpoint can be extended; image generation is ready now.' });
    }

    const pathname = decodeURIComponent(url.pathname);
    let file = resolve(root, '.' + pathname);
    if (file !== resolve(root) && !file.startsWith(resolve(root) + '/')) return json(res, 404, { error:'Not found' });
    let info;
    try { info = await stat(file); } catch { return json(res, 404, { error:'Not found' }); }
    if (info.isDirectory()) file = join(file, 'index.html');
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type':mime[extname(file)] || 'application/octet-stream', 'Cache-Control':'no-cache' });
    res.end(content);
  } catch (error) {
    return json(res, 500, { error:error.message || 'Server error' });
  }
});

server.listen(port, '0.0.0.0', () => console.log(`Server listening on http://0.0.0.0:${port}`));
