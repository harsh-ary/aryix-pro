const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const axios = require('axios');
const { createCanvas } = require('canvas');
const path = require('path');
const net = require('net');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(__dirname)); // Serve static files from current directory

// Store generation history (temporary)
const generationHistory = [];

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'ARYIX PRO is running',
    timestamp: new Date().toISOString()
  });
});

// Generate image endpoint with enhanced features
app.post('/generate', async (req, res) => {
  try {
    const { prompt, ratio = '1:1', style = 'photorealistic' } = req.body;
    
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    console.log(`🎨 ARYIX PRO Generating: "${prompt}", Ratio: ${ratio}, Style: ${style}`);

    // Enhanced prompt based on style
    let enhancedPrompt = prompt;
    switch(style) {
      case 'cinematic':
        enhancedPrompt = `cinematic, movie scene, ${prompt}, dramatic lighting, 4k, highly detailed`;
        break;
      case 'anime':
        enhancedPrompt = `anime style, studio ghibli, ${prompt}, vibrant colors, masterpiece, trending on pixiv`;
        break;
      case 'artistic':
        enhancedPrompt = `digital art, concept art, ${prompt}, artistic, artstation, behance, high quality`;
        break;
      default:
        enhancedPrompt = `photorealistic, ${prompt}, ultra detailed, 8k, professional photography, award winning`;
    }

    // Map ratio to dimensions
    let width, height;
    switch(ratio) {
      case '16:9':
        width = 1344;
        height = 768;
        break;
      case '9:16':
        width = 768;
        height = 1344;
        break;
      case '2:3':
        width = 896;
        height = 1344;
        break;
      case '3:2':
        width = 1344;
        height = 896;
        break;
      case '4:5':
        width = 1024;
        height = 1280;
        break;
      default: // 1:1
        width = 1024;
        height = 1024;
    }

    let base64Image;
    
    // Try Stability AI API if key exists
    if (process.env.API_KEY && process.env.API_KEY !== 'your_stabilityai_api_key_here') {
      try {
        const response = await axios.post(
          'https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image',
          {
            text_prompts: [{ text: enhancedPrompt, weight: 1 }],
            cfg_scale: 7,
            height: height,
            width: width,
            samples: 1,
            steps: 30,
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'Authorization': `Bearer ${process.env.API_KEY}`
            },
            timeout: 30000
          }
        );

        base64Image = response.data.artifacts[0].base64;
        console.log('✅ API generation successful');
      } catch (apiError) {
        console.log('⚠️ API failed, using enhanced fallback');
        base64Image = await generateEnhancedMockImage(prompt, ratio, style, width, height);
      }
    } else {
      console.log('🎨 Using enhanced fallback image generator');
      base64Image = await generateEnhancedMockImage(prompt, ratio, style, width, height);
    }

    // Store in history
    const imageData = {
      id: Date.now().toString(),
      prompt: prompt,
      ratio: ratio,
      style: style,
      timestamp: new Date().toISOString(),
      image: base64Image
    };
    
    generationHistory.unshift(imageData);
    if (generationHistory.length > 10) generationHistory.pop();

    res.json({ 
      image: base64Image,
      id: imageData.id,
      prompt: prompt,
      ratio: ratio,
      style: style,
      timestamp: imageData.timestamp
    });

  } catch (error) {
    console.error('❌ Generation error:', error.message);
    
    // Send fallback image
    const fallbackImage = await generateEnhancedMockImage(
      req.body.prompt || 'Error', 
      req.body.ratio || '1:1', 
      req.body.style || 'photorealistic',
      1024, 1024
    );
    
    res.json({ 
      image: fallbackImage,
      prompt: req.body.prompt,
      ratio: req.body.ratio,
      style: req.body.style,
      fallback: true
    });
  }
});

// Enhanced mock image generator with better visuals
async function generateEnhancedMockImage(prompt, ratio, style, width, height) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Professional gradient based on style
  let gradient;
  switch(style) {
    case 'cinematic':
      gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#1a1a2e');
      gradient.addColorStop(0.5, '#16213e');
      gradient.addColorStop(1, '#0f3460');
      break;
    case 'anime':
      gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#ff9a9e');
      gradient.addColorStop(0.5, '#fad0c4');
      gradient.addColorStop(1, '#fbc2eb');
      break;
    case 'artistic':
      gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#667eea');
      gradient.addColorStop(0.5, '#764ba2');
      gradient.addColorStop(1, '#6b8cff');
      break;
    default: // photorealistic
      gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#2b5876');
      gradient.addColorStop(0.5, '#4e4376');
      gradient.addColorStop(1, '#1e3c72');
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Add glow effects
  ctx.shadowColor = '#0066ff';
  ctx.shadowBlur = 30;
  
  // Draw geometric patterns based on ratio
  const shapes = ratio === '16:9' ? 8 : ratio === '9:16' ? 6 : 5;
  for (let i = 0; i < shapes; i++) {
    ctx.beginPath();
    ctx.arc(
      width * (0.1 + (i * 0.12)), 
      height * (0.2 + (i * 0.1)), 
      50 + i * 15, 
      0, 
      Math.PI * 2
    );
    ctx.strokeStyle = `rgba(255,255,255,${0.1 + i * 0.03})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Add grid pattern
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i < width; i += 60) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, height);
    ctx.stroke();
  }
  for (let i = 0; i < height; i += 60) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(width, i);
    ctx.stroke();
  }

  // Draw central element
  ctx.shadowBlur = 40;
  ctx.shadowColor = '#0066ff';
  ctx.beginPath();
  ctx.arc(width/2, height/2, 120, 0, Math.PI * 2);
  ctx.strokeStyle = '#0066ff';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Add text
  ctx.shadowBlur = 0;
  ctx.font = 'bold 28px "Inter", Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillText(prompt.substring(0, 25) + '...', 40, height - 80);

  ctx.font = 'bold 22px "Inter", Arial';
  ctx.fillStyle = '#0066ff';
  ctx.fillText(`ARYIX PRO · ${ratio} · ${style}`, 40, height - 40);

  ctx.font = '16px "Inter", Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillText('arya-tech-info', width - 200, height - 40);

  return canvas.toDataURL('image/png').split(',')[1];
}

// Download endpoint
app.post('/download', express.json({ limit: '50mb' }), (req, res) => {
  try {
    const { image, filename = `aryix-${Date.now()}.png` } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: 'No image data provided' });
    }

    const imageBuffer = Buffer.from(image, 'base64');
    
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', imageBuffer.length);
    res.send(imageBuffer);

  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
});

// Get generation history
app.get('/history', (req, res) => {
  res.json(generationHistory);
});

// Serve the main HTML page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Function to find available port
function findAvailablePort(startPort, callback) {
  const server = net.createServer();
  
  server.listen(startPort, () => {
    server.once('close', () => {
      callback(startPort);
    });
    server.close();
  });
  
  server.on('error', () => {
    findAvailablePort(startPort + 1, callback);
  });
}

// Start server with auto-port finding
findAvailablePort(PORT, (availablePort) => {
  app.listen(availablePort, () => {
    console.log(`
    ╔════════════════════════════════════════════════════╗
    ║                                                    ║
    ║   🚀 ARYIX PRO - ADVANCED AI IMAGE GENERATOR      ║
    ║   📍 http://localhost:${availablePort}               ║
    ║   🔧 Environment: ${process.env.NODE_ENV || 'development'}          ║
    ║   ⚡ Status: ONLINE                                  ║
    ║   ✨ Features: 6 Ratios · 4 Styles · Download      ║
    ║   🏷️  Version: 2.0.0                                ║
    ║                                                    ║
    ╚════════════════════════════════════════════════════╝
    `);
  });
});