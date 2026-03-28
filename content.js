// content.js - 内容脚本，用于从页面提取资源

console.log('content.js loaded');

// 获取所有图片元素
function getImages() {
  const images = [];
  const imgElements = document.querySelectorAll('img');
  
  imgElements.forEach(img => {
    const src = img.src || img.dataset.src || img.getAttribute('data-src');
    if (src) {
      images.push({
        type: 'image',
        url: src,
        name: getImageName(src, 'img')
      });
    }
  });
  
  return images;
}

// 获取背景图片
function getBackgroundImages() {
  const backgrounds = [];
  const allElements = document.querySelectorAll('*');
  
  allElements.forEach(element => {
    const style = window.getComputedStyle(element);
    const backgroundImage = style.backgroundImage;
    
    if (backgroundImage && backgroundImage !== 'none') {
      // 提取URL
      const urlMatch = backgroundImage.match(/url\(["']?([^"']+)["']?\)/);
      if (urlMatch && urlMatch[1]) {
        backgrounds.push({
          type: 'background',
          url: urlMatch[1],
          name: getImageName(urlMatch[1], 'bg')
        });
      }
    }
  });
  
  return backgrounds;
}

// 获取音频元素
function getAudio() {
  const audioFiles = [];
  const audioElements = document.querySelectorAll('audio');
  
  audioElements.forEach(audio => {
    // 获取所有source子元素
    const sources = audio.querySelectorAll('source');
    sources.forEach(source => {
      const src = source.src;
      if (src) {
        audioFiles.push({
          type: 'audio',
          url: src,
          name: getAudioName(src, 'audio')
        });
      }
    });
    
    // 也检查audio元素本身的src属性
    const src = audio.src;
    if (src && !audioFiles.some(a => a.url === src)) {
      audioFiles.push({
        type: 'audio',
        url: src,
        name: getAudioName(src, 'audio')
      });
    }
  });
  
  return audioFiles;
}

// 获取视频元素
function getVideo() {
  const videoFiles = [];
  const videoElements = document.querySelectorAll('video');
  
  videoElements.forEach(video => {
    // 获取所有source子元素
    const sources = video.querySelectorAll('source');
    sources.forEach(source => {
      const src = source.src;
      if (src) {
        videoFiles.push({
          type: 'video',
          url: src,
          name: getVideoName(src, 'video')
        });
      }
    });
    
    // 也检查video元素本身的src属性
    const src = video.src;
    if (src && !videoFiles.some(v => v.url === src)) {
      videoFiles.push({
        type: 'video',
        url: src,
        name: getVideoName(src, 'video')
      });
    }
  });
  
  return videoFiles;
}

// 获取CSS文件中的图片
function getCssImages() {
  const cssImages = [];
  
  try {
    // 遍历所有样式表
    for (const sheet of document.styleSheets) {
      try {
        const rules = sheet.cssRules || sheet.rules;
        if (!rules) continue;
        
        for (const rule of rules) {
          if (rule.style && rule.style.backgroundImage) {
            const urlMatch = rule.style.backgroundImage.match(/url\(["']?([^"']+)["']?\)/);
            if (urlMatch && urlMatch[1]) {
              cssImages.push({
                type: 'css-image',
                url: urlMatch[1],
                name: getImageName(urlMatch[1], 'css')
              });
            }
          }
        }
      } catch (e) {
        // 跨域样式表会抛出异常，忽略
      }
    }
  } catch (e) {
    console.error('Error getting CSS images:', e);
  }
  
  return cssImages;
}

// 从URL获取文件名（移除查询参数和哈希）
function getImageName(url, prefix) {
  try {
    const urlObj = new URL(url, window.location.href);
    const pathname = urlObj.pathname;
    
    // 获取文件名部分
    let filename = pathname.split('/').pop() || `image_${Date.now()}`;
    
    // 移除查询参数和哈希
    filename = filename.split('?')[0].split('#')[0];
    
    // 如果文件名为空或没有扩展名，添加默认扩展名
    if (!filename || filename === '') {
      filename = `image_${Date.now()}.jpg`;
    } else if (!filename.includes('.')) {
      // 如果没有扩展名，添加默认扩展名
      filename = `${filename}.jpg`;
    }
    
    return filename;
  } catch (e) {
    // 如果URL解析失败，生成一个安全的文件名
    return `${prefix}_${Date.now()}.${getExt(url)}`;
  }
}

// 从URL获取音频文件名
function getAudioName(url, prefix) {
  try {
    const urlObj = new URL(url, window.location.href);
    const pathname = urlObj.pathname;
    
    // 获取文件名部分
    let filename = pathname.split('/').pop() || `audio_${Date.now()}`;
    
    // 移除查询参数和哈希
    filename = filename.split('?')[0].split('#')[0];
    
    // 如果文件名为空或没有扩展名，添加默认扩展名
    if (!filename || filename === '') {
      filename = `audio_${Date.now()}.mp3`;
    } else if (!filename.includes('.')) {
      // 如果没有扩展名，添加默认扩展名
      filename = `${filename}.mp3`;
    }
    
    return filename;
  } catch (e) {
    return `${prefix}_${Date.now()}.${getExt(url)}`;
  }
}

// 从URL获取视频文件名
function getVideoName(url, prefix) {
  try {
    const urlObj = new URL(url, window.location.href);
    const pathname = urlObj.pathname;
    
    // 获取文件名部分
    let filename = pathname.split('/').pop() || `video_${Date.now()}`;
    
    // 移除查询参数和哈希
    filename = filename.split('?')[0].split('#')[0];
    
    // 如果文件名为空或没有扩展名，添加默认扩展名
    if (!filename || filename === '') {
      filename = `video_${Date.now()}.mp4`;
    } else if (!filename.includes('.')) {
      // 如果没有扩展名，添加默认扩展名
      filename = `${filename}.mp4`;
    }
    
    return filename;
  } catch (e) {
    return `${prefix}_${Date.now()}.${getExt(url)}`;
  }
}

// 获取文件扩展名（从URL中提取，移除查询参数）
function getExt(url) {
  try {
    // 先尝试从URL中提取文件名
    const urlObj = new URL(url, window.location.href);
    const pathname = urlObj.pathname;
    const filename = pathname.split('/').pop();
    
    if (filename && filename.includes('.')) {
      const ext = filename.split('.').pop().split('?')[0].split('#')[0];
      if (ext && /^[a-zA-Z0-9]+$/.test(ext) && ext.length <= 10) {
        return ext.toLowerCase();
      }
    }
    
    // 如果无法从路径提取，尝试从URL字符串中匹配
    const match = url.match(/\.([a-zA-Z0-9]+)(?:\?|#|$)/);
    if (match) {
      const ext = match[1].toLowerCase();
      if (/^[a-zA-Z0-9]+$/.test(ext) && ext.length <= 10) {
        return ext;
      }
    }
    
    // 默认扩展名
    return 'jpg';
  } catch (e) {
    return 'jpg';
  }
}

// 主函数：获取所有资源
function getAllResources(options) {
  const resources = [];
  
  // 添加图片
  resources.push(...getImages());
  
  // 添加背景图片（如果选项启用）
  if (options && options.includeAllImages) {
    resources.push(...getBackgroundImages());
    resources.push(...getCssImages());
  }
  
  // 添加音频
  resources.push(...getAudio());
  
  // 添加视频（如果选项启用）
  if (options && options.includeVideo) {
    resources.push(...getVideo());
  }
  
  // 去重
  const uniqueResources = [];
  const seenUrls = new Set();
  
  for (const resource of resources) {
    if (!seenUrls.has(resource.url)) {
      seenUrls.add(resource.url);
      uniqueResources.push(resource);
    }
  }
  
  return uniqueResources;
}

// 监听来自扩展的消息
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  console.log('content.js - Received message:', request.action);
  console.log('content.js - Sender:', sender);
  console.log('content.js - Request:', request);
  
  if (request.action === 'getResources') {
    const resources = getAllResources(request.options);
    console.log('content.js - Resources found:', resources.length);
    console.log('content.js - Sending response:', { resources: resources });
    
    // 发送响应
    try {
      sendResponse({ resources: resources });
      console.log('content.js - Response sent successfully1');
    } catch (e) {
      console.error('content.js - Error sending response:', e);
    }
    
    return true; // 保持消息通道开放
  }
  
  // 返回 true 表示我们会异步发送响应
  return true;
});